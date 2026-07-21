const express = require('express');
const paymentController = require('../controllers/paymentController');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authenticate');
const {
  groupIdParamValidator,
  rechargeIntentValidator,
  settlementIntentValidator,
  verifyRazorpayValidator,
} = require('../validators/paymentValidator');

const router = express.Router({ mergeParams: true });

/**
 * @swagger
 * tags:
 *   name: Payments
 *   description: Stripe/Razorpay payment intent creation and verification
 */

router.use(authenticate);

router.get('/', groupIdParamValidator, validate, paymentController.listPayments);

router.post('/stripe/recharge-intent', rechargeIntentValidator, validate, paymentController.createStripeRechargeIntent);
router.post(
  '/stripe/settlement-intent',
  settlementIntentValidator,
  validate,
  paymentController.createStripeSettlementIntent
);

router.post(
  '/razorpay/recharge-order',
  rechargeIntentValidator,
  validate,
  paymentController.createRazorpayRechargeOrder
);
router.post(
  '/razorpay/settlement-order',
  settlementIntentValidator,
  validate,
  paymentController.createRazorpaySettlementOrder
);
router.post('/razorpay/verify', verifyRazorpayValidator, validate, paymentController.verifyRazorpayPayment);

module.exports = router;
