const mongoose = require('mongoose');

const ACTIVITY_ACTIONS = [
  'user_blocked',
  'user_unblocked',
  'user_role_changed',
  'user_deleted',
  'group_suspended',
  'group_unsuspended',
  'group_deleted',
  'report_resolved',
  'report_dismissed',
  'setting_updated',
];

const activityLogSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: ACTIVITY_ACTIONS,
      required: true,
    },
    targetType: {
      type: String,
      enum: ['user', 'group', 'report', 'setting'],
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ targetType: 1, targetId: 1 });

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);

module.exports = { ActivityLog, ACTIVITY_ACTIONS };
