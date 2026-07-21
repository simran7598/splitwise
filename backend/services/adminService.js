const adminRepository = require('../repositories/adminRepository');
const notificationService = require('./notificationService');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { ROLES } = require('../models/User');

class AdminService {
  async _log(adminId, action, targetType, targetId, details = {}) {
    try {
      await adminRepository.logActivity({ admin: adminId, action, targetType, targetId, details });
    } catch (err) {
      logger.error(`Failed to write activity log for ${action} on ${targetType} ${targetId}: ${err.message}`);
    }
  }

  // ---- Users ----

  async listUsers(filters) {
    return adminRepository.findUsersPaginated(filters);
  }

  async getUserDetail(userId) {
    const user = await adminRepository.findUserById(userId);
    if (!user) throw ApiError.notFound('User not found');
    return user;
  }

  async blockUser(adminId, userId, reason) {
    const user = await adminRepository.findUserById(userId);
    if (!user) throw ApiError.notFound('User not found');
    if (user.role === 'platform_admin') throw ApiError.forbidden('Cannot block another platform admin');

    await adminRepository.updateUser(userId, { isBlocked: true });
    await this._log(adminId, 'user_blocked', 'user', userId, { reason });

    notificationService
      .notifyUser(userId, {
        type: 'member_removed',
        title: 'Your account has been blocked',
        message: reason || 'Your account has been blocked by an administrator.',
      })
      .catch((err) => logger.error(`Notification dispatch failed (user_blocked): ${err.message}`));

    return adminRepository.findUserById(userId);
  }

  async unblockUser(adminId, userId) {
    const user = await adminRepository.findUserById(userId);
    if (!user) throw ApiError.notFound('User not found');

    await adminRepository.updateUser(userId, { isBlocked: false, failedLoginAttempts: 0, lockUntil: null });
    await this._log(adminId, 'user_unblocked', 'user', userId, {});

    return adminRepository.findUserById(userId);
  }

  async changeUserRole(adminId, userId, newRole) {
    if (!ROLES.includes(newRole)) throw ApiError.badRequest(`Invalid role: ${newRole}`);

    const user = await adminRepository.findUserById(userId);
    if (!user) throw ApiError.notFound('User not found');

    const previousRole = user.role;
    await adminRepository.updateUser(userId, { role: newRole });
    await this._log(adminId, 'user_role_changed', 'user', userId, { from: previousRole, to: newRole });

    return adminRepository.findUserById(userId);
  }

  async deleteUser(adminId, userId) {
    const user = await adminRepository.findUserById(userId);
    if (!user) throw ApiError.notFound('User not found');
    if (user.role === 'platform_admin') throw ApiError.forbidden('Cannot delete another platform admin');

    await adminRepository.deleteUser(userId);
    await this._log(adminId, 'user_deleted', 'user', userId, { email: user.email });

    return { message: 'User deleted successfully' };
  }

  // ---- Groups ----

  async listGroups(filters) {
    return adminRepository.findGroupsPaginated(filters);
  }

  async getGroupDetail(groupId) {
    const group = await adminRepository.findGroupById(groupId);
    if (!group) throw ApiError.notFound('Group not found');
    return group;
  }

  async suspendGroup(adminId, groupId, reason) {
    const group = await adminRepository.findGroupById(groupId);
    if (!group) throw ApiError.notFound('Group not found');

    await adminRepository.updateGroup(groupId, { 'settings.isArchived': true });
    await this._log(adminId, 'group_suspended', 'group', groupId, { reason });

    return adminRepository.findGroupById(groupId);
  }

  async unsuspendGroup(adminId, groupId) {
    const group = await adminRepository.findGroupById(groupId);
    if (!group) throw ApiError.notFound('Group not found');

    await adminRepository.updateGroup(groupId, { 'settings.isArchived': false });
    await this._log(adminId, 'group_unsuspended', 'group', groupId, {});

    return adminRepository.findGroupById(groupId);
  }

  async deleteGroup(adminId, groupId) {
    const group = await adminRepository.findGroupById(groupId);
    if (!group) throw ApiError.notFound('Group not found');

    await adminRepository.deleteGroup(groupId);
    await this._log(adminId, 'group_deleted', 'group', groupId, { name: group.name });

    return { message: 'Group deleted successfully' };
  }

  // ---- Platform analytics ----

  async getPlatformAnalytics() {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [totalUsers, totalGroups, totalExpenses, expenseVolume, totalPayments, newUsers30d, newGroups30d, blockedUsers] =
      await Promise.all([
        adminRepository.countUsers(),
        adminRepository.countGroups(),
        adminRepository.countExpenses(),
        adminRepository.sumExpenseVolume(),
        adminRepository.countPayments({ status: 'succeeded' }),
        adminRepository.newUsersSince(thirtyDaysAgo),
        adminRepository.newGroupsSince(thirtyDaysAgo),
        adminRepository.countUsers({ isBlocked: true }),
      ]);

    return {
      totalUsers,
      totalGroups,
      totalExpenses,
      expenseVolume: Math.round(expenseVolume * 100) / 100,
      totalSuccessfulPayments: totalPayments,
      newUsersLast30Days: newUsers30d,
      newGroupsLast30Days: newGroups30d,
      blockedUsers,
    };
  }

  async listPayments(filters) {
    return adminRepository.findPaymentsPaginated(filters);
  }

  // ---- Reports / moderation ----

  async submitReport(reporterId, payload) {
    if (payload.targetType === 'user' && payload.targetUser?.toString() === reporterId.toString()) {
      throw ApiError.badRequest('You cannot report yourself');
    }
    return adminRepository.createReport({ ...payload, reportedBy: reporterId });
  }

  async listReports(filters) {
    return adminRepository.findReportsPaginated(filters);
  }

  async resolveReport(adminId, reportId, resolutionNote) {
    const report = await adminRepository.findReportById(reportId);
    if (!report) throw ApiError.notFound('Report not found');
    if (report.status !== 'pending') throw ApiError.badRequest('This report has already been resolved');

    const updated = await adminRepository.updateReport(reportId, {
      status: 'resolved',
      resolvedBy: adminId,
      resolvedAt: new Date(),
      resolutionNote,
    });
    await this._log(adminId, 'report_resolved', 'report', reportId, { resolutionNote });

    return updated;
  }

  async dismissReport(adminId, reportId, resolutionNote) {
    const report = await adminRepository.findReportById(reportId);
    if (!report) throw ApiError.notFound('Report not found');
    if (report.status !== 'pending') throw ApiError.badRequest('This report has already been resolved');

    const updated = await adminRepository.updateReport(reportId, {
      status: 'dismissed',
      resolvedBy: adminId,
      resolvedAt: new Date(),
      resolutionNote,
    });
    await this._log(adminId, 'report_dismissed', 'report', reportId, { resolutionNote });

    return updated;
  }

  // ---- Activity log ----

  async listActivityLog(filters) {
    return adminRepository.findActivityLogPaginated(filters);
  }

  // ---- Settings ----

  async getSettings() {
    return adminRepository.getAllSettings();
  }

  async updateSetting(adminId, key, value) {
    const updated = await adminRepository.updateSetting(key, value, adminId);
    await this._log(adminId, 'setting_updated', 'setting', updated._id, { key, value });
    return updated;
  }
}

module.exports = new AdminService();
