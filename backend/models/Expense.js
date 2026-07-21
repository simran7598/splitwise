const mongoose = require('mongoose');

const SPLIT_TYPES = ['equal', 'exact', 'percentage', 'shares'];

const payerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const splitSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    percentage: { type: Number },
    shares: { type: Number },
    settled: { type: Boolean, default: false },
  },
  { _id: false }
);

const attachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    filename: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const commentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const expenseSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Expense description is required'],
      trim: true,
      maxlength: 120,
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
    // When the expense was entered in a currency different from the group's
    // default currency, these preserve what the user actually typed/paid in.
    // `amount`/`currency` above always hold the group-default-currency
    // equivalent, so every downstream split/balance calculation can keep
    // operating on them unchanged regardless of multi-currency expenses.
    originalAmount: {
      type: Number,
      default: null,
    },
    originalCurrency: {
      type: String,
      uppercase: true,
      minlength: 3,
      maxlength: 3,
      default: null,
    },
    exchangeRate: {
      type: Number,
      default: null,
    },
    category: {
      type: String,
      default: 'Other',
      trim: true,
    },
    splitType: {
      type: String,
      enum: SPLIT_TYPES,
      default: 'equal',
    },
    payers: {
      type: [payerSchema],
      required: true,
      validate: {
        validator: (arr) => arr.length > 0,
        message: 'At least one payer is required',
      },
    },
    splits: {
      type: [splitSchema],
      required: true,
      validate: {
        validator: (arr) => arr.length > 0,
        message: 'At least one participant is required',
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    comments: {
      type: [commentSchema],
      default: [],
    },
    expenseDate: {
      type: Date,
      default: Date.now,
    },
    isRecurring: {
      type: Boolean,
      default: false,
    },
    recurringBillRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RecurringBill',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lastEditedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

expenseSchema.index({ group: 1, isDeleted: 1, expenseDate: -1 });
expenseSchema.index({ group: 1, category: 1 });
expenseSchema.index({ 'splits.user': 1 });

const Expense = mongoose.model('Expense', expenseSchema);

module.exports = { Expense, SPLIT_TYPES };
