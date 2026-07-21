const mongoose = require('mongoose');

const SETTLEMENT_METHODS = ['cash', 'bank_transfer', 'upi', 'other'];

const settlementSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      index: true,
    },
    payer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    payee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amount: {
      type: Number,
      required: [true, 'Settlement amount is required'],
      min: [0.01, 'Amount must be greater than zero'],
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
      minlength: 3,
      maxlength: 3,
    },
    method: {
      type: String,
      enum: SETTLEMENT_METHODS,
      default: 'cash',
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    settledAt: {
      type: Date,
      default: Date.now,
    },
    // Reserved for the upcoming Payments module (Stripe/Razorpay), where a
    // settlement can be created automatically from a completed online payment
    // instead of a manual record.
    paymentRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
  },
  { timestamps: true }
);

settlementSchema.index({ group: 1, settledAt: -1 });
settlementSchema.pre('validate', function (next) {
  if (this.payer && this.payee && this.payer.toString() === this.payee.toString()) {
    next(new Error('A settlement cannot have the same payer and payee'));
  } else {
    next();
  }
});

const Settlement = mongoose.model('Settlement', settlementSchema);

module.exports = { Settlement, SETTLEMENT_METHODS };
