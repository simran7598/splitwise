const mongoose = require('mongoose');

const PAYMENT_GATEWAYS = ['stripe', 'razorpay'];
const PAYMENT_PURPOSES = ['wallet_recharge', 'settlement'];
const PAYMENT_STATUSES = ['created', 'succeeded', 'failed', 'refunded'];

const paymentSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true, // the person paying
    },
    purpose: {
      type: String,
      enum: PAYMENT_PURPOSES,
      required: true,
    },
    gateway: {
      type: String,
      enum: PAYMENT_GATEWAYS,
      required: true,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than zero'],
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
      minlength: 3,
      maxlength: 3,
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'created',
    },
    // Stripe-specific
    stripePaymentIntentId: { type: String, default: null, index: true, sparse: true },
    stripeClientSecret: { type: String, default: null, select: false },
    // Razorpay-specific
    razorpayOrderId: { type: String, default: null, index: true, sparse: true },
    razorpayPaymentId: { type: String, default: null },
    // Only populated when purpose === 'settlement': the intended recipient and
    // an optional note, used to create the Settlement record once payment succeeds.
    settlementDetails: {
      payee: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      note: { type: String, trim: true, maxlength: 300, default: '' },
    },
    failureReason: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

paymentSchema.index({ group: 1, createdAt: -1 });

const Payment = mongoose.model('Payment', paymentSchema);

module.exports = { Payment, PAYMENT_GATEWAYS, PAYMENT_PURPOSES, PAYMENT_STATUSES };
