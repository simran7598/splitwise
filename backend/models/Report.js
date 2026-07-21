const mongoose = require('mongoose');

const REPORT_REASONS = ['spam', 'harassment', 'fraud', 'inappropriate_content', 'other'];
const REPORT_STATUSES = ['pending', 'resolved', 'dismissed'];

const reportSchema = new mongoose.Schema(
  {
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    targetType: {
      type: String,
      enum: ['user', 'group'],
      required: true,
    },
    targetUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    targetGroup: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      default: null,
    },
    reason: {
      type: String,
      enum: REPORT_REASONS,
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: 'pending',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });

reportSchema.pre('validate', function (next) {
  if (this.targetType === 'user' && !this.targetUser) {
    return next(new Error('targetUser is required when targetType is "user"'));
  }
  if (this.targetType === 'group' && !this.targetGroup) {
    return next(new Error('targetGroup is required when targetType is "group"'));
  }
  next();
});

const Report = mongoose.model('Report', reportSchema);

module.exports = { Report, REPORT_REASONS, REPORT_STATUSES };
