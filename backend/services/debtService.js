const expenseService = require('./expenseService');
const settlementRepository = require('../repositories/settlementRepository');
const groupRepository = require('../repositories/groupRepository');
const notificationService = require('./notificationService');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { simplifyDebts } = require('../utils/debtSimplifier');

class DebtService {
  async _getGroupOrThrow(groupId) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    return group;
  }

  /**
   * Returns the minimum set of transactions needed to settle every member's
   * balance in the group, computed from the current net balances (which
   * already account for expenses and any prior settlements).
   */
  async getSimplifiedDebts(userId, groupId) {
    const balances = await expenseService.getGroupBalances(userId, groupId);
    const transactions = simplifyDebts(balances);
    return { balances, transactions };
  }

  async recordSettlement(userId, groupId, { payer, payee, amount, method, note, settledAt }) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    if (!group.isMember(payer) || !group.isMember(payee)) {
      throw ApiError.badRequest('Both payer and payee must be members of the group');
    }
    if (payer.toString() === payee.toString()) {
      throw ApiError.badRequest('Payer and payee must be different people');
    }

    // Only the payer themself or a group admin can record a settlement on the payer's behalf
    if (userId.toString() !== payer.toString() && !group.isAdmin(userId)) {
      throw ApiError.forbidden('Only the payer or a group admin can record this settlement');
    }

    const settlement = await settlementRepository.create({
      group: groupId,
      payer,
      payee,
      amount,
      currency: group.defaultCurrency,
      method: method || 'cash',
      note,
      settledAt: settledAt || new Date(),
      recordedBy: userId,
    });

    notificationService
      .notifyUser(payee, {
        type: 'payment_completed',
        title: 'Payment recorded',
        message: `A payment of ${group.defaultCurrency} ${amount.toFixed(2)} was recorded in "${group.name}".`,
        relatedGroup: groupId,
        relatedUser: payer,
      })
      .catch((err) => logger.error(`Notification dispatch failed (payment_completed): ${err.message}`));

    return settlementRepository.findById(settlement._id);
  }

  async listSettlements(userId, groupId) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    return settlementRepository.findAllForGroup(groupId);
  }
}

module.exports = new DebtService();
