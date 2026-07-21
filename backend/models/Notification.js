const mongoose = require('mongoose');

const NOTIFICATION_TYPES = [
  'group_invite',
  'join_request',
  'expense_added',
  'expense_updated',
  'expense_comment',
  'settlement_reminder',
  'payment_completed',
  'bill_reminder',
  'wallet_recharge',
  'group_join_approved',
  'member_removed',
  'role_changed',
];

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    relatedGroup: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', default: null },
    relatedExpense: { type: mongoose.Schema.Types.ObjectId, ref: 'Expense', default: null },
    relatedUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, isRead: 1 });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = { Notification, NOTIFICATION_TYPES };
