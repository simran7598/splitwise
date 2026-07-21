const paymentRepository = require('../repositories/paymentRepository');
const groupRepository = require('../repositories/groupRepository');
const settlementRepository = require('../repositories/settlementRepository');
const walletService = require('./walletService');
const notificationService = require('./notificationService');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { getStripeClient, getRazorpayClient } = require('../config/paymentGateways');
const { verifyRazorpaySignature, verifyRazorpayWebhookSignature } = require('../utils/paymentSecurity');
const { toCents } = require('../utils/moneyMath');

class PaymentService {
  async _getGroupOrThrow(groupId) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    return group;
  }

  async _assertMember(group, userId) {
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');
  }

  async createStripeRechargeIntent(userId, groupId, { amount }) {
    const group = await this._getGroupOrThrow(groupId);
    await this._assertMember(group, userId);

    const payment = await paymentRepository.create({
      group: groupId,
      user: userId,
      purpose: 'wallet_recharge',
      gateway: 'stripe',
      amount,
      currency: group.defaultCurrency,
    });

    const stripe = getStripeClient();
    const intent = await stripe.paymentIntents.create({
      amount: toCents(amount),
      currency: group.defaultCurrency.toLowerCase(),
      metadata: { paymentId: payment._id.toString(), groupId: groupId.toString(), purpose: 'wallet_recharge' },
    });

    await paymentRepository.updateById(payment._id, {
      stripePaymentIntentId: intent.id,
      stripeClientSecret: intent.client_secret,
    });

    return { paymentId: payment._id, clientSecret: intent.client_secret };
  }

  async createStripeSettlementIntent(userId, groupId, { payee, amount, note }) {
    const group = await this._getGroupOrThrow(groupId);
    await this._assertMember(group, userId);
    if (!group.isMember(payee)) throw ApiError.badRequest('Payee must be a member of the group');
    if (userId.toString() === payee.toString()) throw ApiError.badRequest('You cannot settle a debt with yourself');

    const payment = await paymentRepository.create({
      group: groupId,
      user: userId,
      purpose: 'settlement',
      gateway: 'stripe',
      amount,
      currency: group.defaultCurrency,
      settlementDetails: { payee, note },
    });

    const stripe = getStripeClient();
    const intent = await stripe.paymentIntents.create({
      amount: toCents(amount),
      currency: group.defaultCurrency.toLowerCase(),
      metadata: { paymentId: payment._id.toString(), groupId: groupId.toString(), purpose: 'settlement' },
    });

    await paymentRepository.updateById(payment._id, {
      stripePaymentIntentId: intent.id,
      stripeClientSecret: intent.client_secret,
    });

    return { paymentId: payment._id, clientSecret: intent.client_secret };
  }

  /**
   * Handles an incoming Stripe webhook event. `rawBody` MUST be the raw
   * (unparsed) request body Buffer - Stripe's signature check fails on
   * anything that has been through express.json() first.
   */
  async handleStripeWebhook(rawBody, signature) {
    const stripe = getStripeClient();
    let event;

    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      logger.warn(`Stripe webhook signature verification failed: ${err.message}`);
      throw ApiError.badRequest(`Webhook signature verification failed: ${err.message}`);
    }

    switch (event.type) {
      case 'payment_intent.succeeded': {
        const intent = event.data.object;
        await this._onGatewayPaymentSucceeded({ stripePaymentIntentId: intent.id });
        break;
      }
      case 'payment_intent.payment_failed': {
        const intent = event.data.object;
        const payment = await paymentRepository.findByStripePaymentIntentId(intent.id);
        if (payment) {
          await paymentRepository.updateById(payment._id, {
            status: 'failed',
            failureReason: intent.last_payment_error?.message || 'Payment failed',
          });
        }
        break;
      }
      default:
        logger.info(`Unhandled Stripe webhook event type: ${event.type}`);
    }

    return { received: true };
  }

  async createRazorpayRechargeOrder(userId, groupId, { amount }) {
    const group = await this._getGroupOrThrow(groupId);
    await this._assertMember(group, userId);

    const payment = await paymentRepository.create({
      group: groupId,
      user: userId,
      purpose: 'wallet_recharge',
      gateway: 'razorpay',
      amount,
      currency: group.defaultCurrency,
    });

    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount: toCents(amount),
      currency: group.defaultCurrency,
      receipt: payment._id.toString(),
      notes: { paymentId: payment._id.toString(), groupId: groupId.toString(), purpose: 'wallet_recharge' },
    });

    await paymentRepository.updateById(payment._id, { razorpayOrderId: order.id });

    return { paymentId: payment._id, orderId: order.id, amount: order.amount, currency: order.currency };
  }

  async createRazorpaySettlementOrder(userId, groupId, { payee, amount, note }) {
    const group = await this._getGroupOrThrow(groupId);
    await this._assertMember(group, userId);
    if (!group.isMember(payee)) throw ApiError.badRequest('Payee must be a member of the group');
    if (userId.toString() === payee.toString()) throw ApiError.badRequest('You cannot settle a debt with yourself');

    const payment = await paymentRepository.create({
      group: groupId,
      user: userId,
      purpose: 'settlement',
      gateway: 'razorpay',
      amount,
      currency: group.defaultCurrency,
      settlementDetails: { payee, note },
    });

    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.create({
      amount: toCents(amount),
      currency: group.defaultCurrency,
      receipt: payment._id.toString(),
      notes: { paymentId: payment._id.toString(), groupId: groupId.toString(), purpose: 'settlement' },
    });

    await paymentRepository.updateById(payment._id, { razorpayOrderId: order.id });

    return { paymentId: payment._id, orderId: order.id, amount: order.amount, currency: order.currency };
  }

  /**
   * Verifies a Razorpay Checkout result on the client (order id + payment id +
   * signature) and, if valid, marks the payment succeeded and applies its effect.
   */
  async verifyRazorpayPayment(userId, { razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
    const payment = await paymentRepository.findByRazorpayOrderId(razorpayOrderId);
    if (!payment) throw ApiError.notFound('Payment not found for this order');
    if (payment.user.toString() !== userId.toString()) {
      throw ApiError.forbidden('This payment does not belong to you');
    }
    if (payment.status === 'succeeded') {
      return payment;
    }

    const isValid = verifyRazorpaySignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
      keySecret: process.env.RAZORPAY_KEY_SECRET,
    });

    if (!isValid) {
      await paymentRepository.updateById(payment._id, { status: 'failed', failureReason: 'Signature verification failed' });
      throw ApiError.badRequest('Payment signature verification failed');
    }

    await paymentRepository.updateById(payment._id, { razorpayPaymentId });
    return this._onGatewayPaymentSucceeded({ paymentId: payment._id });
  }

  /**
   * Handles an incoming Razorpay webhook (used as a durability backstop in
   * case the client never calls verifyRazorpayPayment, e.g. tab closed mid-flow).
   */
  async handleRazorpayWebhook(rawBody, signature) {
    const isValid = verifyRazorpayWebhookSignature({
      rawBody,
      signature,
      webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
    });
    if (!isValid) {
      throw ApiError.badRequest('Razorpay webhook signature verification failed');
    }

    const event = JSON.parse(rawBody.toString());
    if (event.event === 'payment.captured') {
      const orderId = event.payload?.payment?.entity?.order_id;
      if (orderId) {
        const payment = await paymentRepository.findByRazorpayOrderId(orderId);
        if (payment && payment.status !== 'succeeded') {
          await paymentRepository.updateById(payment._id, {
            razorpayPaymentId: event.payload.payment.entity.id,
          });
          await this._onGatewayPaymentSucceeded({ paymentId: payment._id });
        }
      }
    }

    return { received: true };
  }

  async _onGatewayPaymentSucceeded({ paymentId, stripePaymentIntentId }) {
    const payment = paymentId
      ? await paymentRepository.findById(paymentId)
      : await paymentRepository.findByStripePaymentIntentId(stripePaymentIntentId);

    if (!payment) {
      logger.warn('Received a successful payment event for an unknown payment record');
      return null;
    }
    if (payment.status === 'succeeded') {
      return payment;
    }

    await paymentRepository.updateById(payment._id, { status: 'succeeded' });

    if (payment.purpose === 'wallet_recharge') {
      await walletService.creditFromPayment(payment.group, payment.user, payment.amount, payment._id);

      notificationService
        .notifyUser(payment.user, {
          type: 'wallet_recharge',
          title: 'Wallet recharged',
          message: `${payment.currency} ${payment.amount.toFixed(2)} was added to the group wallet.`,
          relatedGroup: payment.group,
        })
        .catch((err) => logger.error(`Notification dispatch failed (wallet_recharge): ${err.message}`));
    } else if (payment.purpose === 'settlement') {
      await settlementRepository.create({
        group: payment.group,
        payer: payment.user,
        payee: payment.settlementDetails.payee,
        amount: payment.amount,
        currency: payment.currency,
        method: payment.gateway === 'stripe' ? 'bank_transfer' : 'upi',
        note: payment.settlementDetails.note || 'Paid online',
        recordedBy: payment.user,
        paymentRef: payment._id,
      });

      notificationService
        .notifyUser(payment.settlementDetails.payee, {
          type: 'payment_completed',
          title: 'Payment received',
          message: `You received a payment of ${payment.currency} ${payment.amount.toFixed(2)}.`,
          relatedGroup: payment.group,
          relatedUser: payment.user,
        })
        .catch((err) => logger.error(`Notification dispatch failed (payment_completed): ${err.message}`));
    }

    return paymentRepository.findById(payment._id);
  }

  async listPayments(userId, groupId, pagination) {
    const group = await this._getGroupOrThrow(groupId);
    await this._assertMember(group, userId);
    return paymentRepository.findForGroup(groupId, pagination);
  }
}

module.exports = new PaymentService();
