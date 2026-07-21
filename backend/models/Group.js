const mongoose = require('mongoose');
const crypto = require('crypto');

const GROUP_MEMBER_ROLES = ['admin', 'member'];
const GROUP_CATEGORIES = ['trip', 'home', 'couple', 'friends', 'work', 'other'];

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: GROUP_MEMBER_ROLES, default: 'member' },
    joinedAt: { type: Date, default: Date.now },
    nickname: { type: String, default: '' },
  },
  { _id: false }
);

const joinRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    requestedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: true, timestamps: false }
);

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Group name is required'],
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    image: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
    },
    category: {
      type: String,
      enum: GROUP_CATEGORIES,
      default: 'other',
    },
    defaultCurrency: {
      type: String,
      default: 'USD',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: {
      type: [memberSchema],
      default: [],
      validate: {
        validator: (arr) => arr.length > 0,
        message: 'A group must have at least one member',
      },
    },
    joinRequests: {
      type: [joinRequestSchema],
      default: [],
    },
    inviteCode: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    settings: {
      requireApprovalToJoin: { type: Boolean, default: true },
      isArchived: { type: Boolean, default: false },
      simplifyDebts: { type: Boolean, default: true },
    },
    expenseCategories: {
      type: [String],
      default: ['Food', 'Transport', 'Rent', 'Utilities', 'Entertainment', 'Shopping', 'Other'],
    },
  },
  { timestamps: true }
);

groupSchema.index({ 'members.user': 1 });
groupSchema.index({ createdBy: 1 });

groupSchema.methods.isMember = function (userId) {
  return this.members.some((m) => m.user.toString() === userId.toString());
};

groupSchema.methods.getMemberRole = function (userId) {
  const member = this.members.find((m) => m.user.toString() === userId.toString());
  return member ? member.role : null;
};

groupSchema.methods.isAdmin = function (userId) {
  return this.getMemberRole(userId) === 'admin';
};

groupSchema.methods.regenerateInviteCode = function () {
  this.inviteCode = crypto.randomBytes(6).toString('hex');
  return this.inviteCode;
};

groupSchema.pre('validate', function (next) {
  if (this.isNew && !this.inviteCode) {
    this.inviteCode = crypto.randomBytes(6).toString('hex');
  }
  next();
});

const Group = mongoose.model('Group', groupSchema);

module.exports = { Group, GROUP_MEMBER_ROLES, GROUP_CATEGORIES };
