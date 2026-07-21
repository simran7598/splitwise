const mongoose = require('mongoose');
const { INTERVALS } = require('../utils/recurrenceCalculator');

const payerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const participantSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number },
    percentage: { type: Number },
    shares: { type: Number },
  },
  { _id: false }
);

const recurringBillSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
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
    category: {
      type: String,
      default: 'Subscription',
      trim: true,
    },
    splitType: {
      type: String,
      enum: ['equal', 'exact', 'percentage', 'shares'],
      default: 'equal',
    },
    payers: {
      type: [payerSchema],
      required: true,
      validate: { validator: (arr) => arr.length > 0, message: 'At least one payer is required' },
    },
    participants: {
      type: [participantSchema],
      required: true,
      validate: { validator: (arr) => arr.length > 0, message: 'At least one participant is required' },
    },
    interval: {
      type: String,
      enum: INTERVALS,
      required: true,
    },
    customIntervalDays: {
      type: Number,
      default: null,
    },
    startDate: {
      type: Date,
      required: true,
    },
    nextDueDate: {
      type: Date,
      required: true,
      index: true,
    },
    lastGeneratedAt: {
      type: Date,
      default: null,
    },
    autoGenerate: {
      type: Boolean,
      default: true,
    },
    reminderDaysBefore: {
      type: Number,
      default: 3,
    },
    reminderSentForCurrentCycle: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

recurringBillSchema.index({ isActive: 1, nextDueDate: 1 });

const RecurringBill = mongoose.model('RecurringBill', recurringBillSchema);

module.exports = RecurringBill;
