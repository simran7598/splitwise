const { User } = require('../models/User');
const { Group } = require('../models/Group');
const { Expense } = require('../models/Expense');
const { Payment } = require('../models/Payment');
const { Report } = require('../models/Report');
const { ActivityLog } = require('../models/ActivityLog');
const { SystemSetting, DEFAULT_SETTINGS } = require('../models/SystemSetting');

class AdminRepository {
  // ---- Users ----

  async findUsersPaginated({ search, role, isBlocked, page = 1, limit = 20 }) {
    const filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }
    if (role) filter.role = role;
    if (isBlocked !== undefined) filter.isBlocked = isBlocked;

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      User.find(filter).sort('-createdAt').skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    return { items, total, page: Number(page), limit: Number(limit) };
  }

  async findUserById(id) {
    return User.findById(id);
  }

  async updateUser(id, update) {
    return User.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  }

  async deleteUser(id) {
    return User.findByIdAndDelete(id);
  }

  async countUsers(filter = {}) {
    return User.countDocuments(filter);
  }

  // ---- Groups ----

  async findGroupsPaginated({ search, isArchived, page = 1, limit = 20 }) {
    const filter = {};
    if (search) filter.name = { $regex: search, $options: 'i' };
    if (isArchived !== undefined) filter['settings.isArchived'] = isArchived;

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Group.find(filter)
        .sort('-createdAt')
        .skip(skip)
        .limit(limit)
        .populate('createdBy', 'name email'),
      Group.countDocuments(filter),
    ]);
    return { items, total, page: Number(page), limit: Number(limit) };
  }

  async findGroupById(id) {
    return Group.findById(id).populate('members.user', 'name email').populate('createdBy', 'name email');
  }

  async updateGroup(id, update) {
    return Group.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  }

  async deleteGroup(id) {
    return Group.findByIdAndDelete(id);
  }

  async countGroups(filter = {}) {
    return Group.countDocuments(filter);
  }

  // ---- Platform-wide stats ----

  async countExpenses() {
    return Expense.countDocuments({ isDeleted: false });
  }

  async sumExpenseVolume() {
    const result = await Expense.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    return result[0]?.total || 0;
  }

  async countPayments(filter = {}) {
    return Payment.countDocuments(filter);
  }

  async findPaymentsPaginated({ status, gateway, page = 1, limit = 20 }) {
    const filter = {};
    if (status) filter.status = status;
    if (gateway) filter.gateway = gateway;

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Payment.find(filter)
        .sort('-createdAt')
        .skip(skip)
        .limit(limit)
        .populate('user', 'name email')
        .populate('group', 'name'),
      Payment.countDocuments(filter),
    ]);
    return { items, total, page: Number(page), limit: Number(limit) };
  }

  async newUsersSince(date) {
    return User.countDocuments({ createdAt: { $gte: date } });
  }

  async newGroupsSince(date) {
    return Group.countDocuments({ createdAt: { $gte: date } });
  }

  // ---- Reports ----

  async createReport(data) {
    return Report.create(data);
  }

  async findReportsPaginated({ status, page = 1, limit = 20 }) {
    const filter = {};
    if (status) filter.status = status;

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Report.find(filter)
        .sort('-createdAt')
        .skip(skip)
        .limit(limit)
        .populate('reportedBy', 'name email')
        .populate('targetUser', 'name email')
        .populate('targetGroup', 'name')
        .populate('resolvedBy', 'name email'),
      Report.countDocuments(filter),
    ]);
    return { items, total, page: Number(page), limit: Number(limit) };
  }

  async findReportById(id) {
    return Report.findById(id);
  }

  async updateReport(id, update) {
    return Report.findByIdAndUpdate(id, update, { new: true });
  }

  // ---- Activity log ----

  async logActivity(data) {
    return ActivityLog.create(data);
  }

  async findActivityLogPaginated({ action, targetType, page = 1, limit = 30 }) {
    const filter = {};
    if (action) filter.action = action;
    if (targetType) filter.targetType = targetType;

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      ActivityLog.find(filter).sort('-createdAt').skip(skip).limit(limit).populate('admin', 'name email'),
      ActivityLog.countDocuments(filter),
    ]);
    return { items, total, page: Number(page), limit: Number(limit) };
  }

  // ---- Settings ----

  async getAllSettings() {
    const existing = await SystemSetting.find();
    const existingKeys = new Set(existing.map((s) => s.key));

    const missingKeys = Object.keys(DEFAULT_SETTINGS).filter((k) => !existingKeys.has(k));
    if (missingKeys.length > 0) {
      await SystemSetting.insertMany(
        missingKeys.map((key) => ({
          key,
          value: DEFAULT_SETTINGS[key].value,
          description: DEFAULT_SETTINGS[key].description,
        }))
      );
      return SystemSetting.find();
    }

    return existing;
  }

  async updateSetting(key, value, updatedBy) {
    return SystemSetting.findOneAndUpdate(
      { key },
      { value, updatedBy },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  }
}

module.exports = new AdminRepository();
