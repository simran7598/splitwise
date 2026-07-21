const expenseRepository = require('../repositories/expenseRepository');
const groupRepository = require('../repositories/groupRepository');
const settlementRepository = require('../repositories/settlementRepository');
const ApiError = require('../utils/ApiError');
const { computeSplits, validatePayers, toDecimal, toCents, scaleEntriesToTotal } = require('../utils/moneyMath');
const currencyConverter = require('../utils/currencyConverter');
const notificationService = require('./notificationService');
const logger = require('../utils/logger');

class ExpenseService {
  async _getGroupOrThrow(groupId) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    return group;
  }

  _assertAllAreMembers(group, userIds) {
    const invalid = userIds.filter((id) => !group.isMember(id));
    if (invalid.length > 0) {
      throw ApiError.badRequest('All payers and participants must be members of the group');
    }
  }

  _buildPayersAndSplits({ amount, splitType, payers, participants }) {
    validatePayers(payers, amount);
    const splits = computeSplits(splitType, amount, participants);
    return { payers, splits };
  }

  async createExpense(userId, groupId, payload) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    const { description, amount, currency, category, splitType, payers, participants, notes, tags, expenseDate, attachments } =
      payload;

    const payerIds = payers.map((p) => p.user);
    const participantIds = participants.map((p) => p.user);
    this._assertAllAreMembers(group, [...new Set([...payerIds, ...participantIds])]);

    // If the expense was entered in a currency other than the group's default,
    // convert the total to the group's currency so all split/balance math
    // downstream can keep operating in a single consistent currency. The
    // original amount/currency the user actually typed is preserved for display.
    const expenseCurrency = (currency || group.defaultCurrency).toUpperCase();
    const groupCurrency = group.defaultCurrency.toUpperCase();
    let convertedAmount = amount;
    let originalAmount = null;
    let originalCurrency = null;
    let exchangeRate = null;

    if (expenseCurrency !== groupCurrency) {
      convertedAmount = await currencyConverter.convert(amount, expenseCurrency, groupCurrency);
      originalAmount = amount;
      originalCurrency = expenseCurrency;
      exchangeRate = Math.round((convertedAmount / amount) * 1e6) / 1e6;
    }

    // Payer amounts in the request are expressed in the expense's original
    // currency, so scale them proportionally when a conversion happened,
    // with rounding reconciled exactly (see scaleEntriesToTotal).
    const scaledPayers =
      expenseCurrency !== groupCurrency ? scaleEntriesToTotal(payers, amount, convertedAmount) : payers;

    // Only 'exact' participants carry a currency amount that needs scaling;
    // percentage/shares/equal participants are currency-agnostic (ratios only).
    const scaledParticipants =
      expenseCurrency !== groupCurrency && splitType === 'exact'
        ? scaleEntriesToTotal(participants, amount, convertedAmount)
        : participants;

    let built;
    try {
      built = this._buildPayersAndSplits({
        amount: convertedAmount,
        splitType,
        payers: scaledPayers,
        participants: scaledParticipants,
      });
    } catch (err) {
      throw ApiError.badRequest(err.message);
    }

    const expense = await expenseRepository.create({
      group: groupId,
      description,
      amount: convertedAmount,
      currency: groupCurrency,
      originalAmount,
      originalCurrency,
      exchangeRate,
      category: category || 'Other',
      splitType,
      payers: built.payers,
      splits: built.splits,
      notes,
      tags,
      expenseDate,
      attachments,
      createdBy: userId,
    });

    await expenseRepository.logHistory({
      expenseId: expense._id,
      groupId,
      action: 'created',
      changedBy: userId,
    });

    const participantIdsToNotify = [...new Set(built.splits.map((s) => s.user.toString()))].filter(
      (id) => id !== userId.toString()
    );
    notificationService
      .notifyUsers(participantIdsToNotify, {
        type: 'expense_added',
        title: `New expense: ${description}`,
        message: `${groupCurrency} ${convertedAmount.toFixed(2)} was added to "${group.name}".`,
        relatedGroup: groupId,
        relatedExpense: expense._id,
        relatedUser: userId,
      })
      .catch((err) => logger.error(`Notification dispatch failed (expense_added): ${err.message}`));

    return expenseRepository.findById(expense._id);
  }

  async getExpense(userId, groupId, expenseId) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    const expense = await expenseRepository.findById(expenseId);
    if (!expense || expense.group.toString() !== groupId.toString()) {
      throw ApiError.notFound('Expense not found');
    }
    return expense;
  }

  async listExpenses(userId, groupId, filters) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    return expenseRepository.findForGroup(groupId, filters);
  }

  async updateExpense(userId, groupId, expenseId, payload) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    const existing = await expenseRepository.findByIdRaw(expenseId);
    if (!existing || existing.isDeleted || existing.group.toString() !== groupId.toString()) {
      throw ApiError.notFound('Expense not found');
    }

    // Only the creator or a group admin can edit an expense
    if (existing.createdBy.toString() !== userId.toString() && !group.isAdmin(userId)) {
      throw ApiError.forbidden('Only the person who added this expense or a group admin can edit it');
    }

    const previousSnapshot = {
      description: existing.description,
      amount: existing.amount,
      category: existing.category,
      splitType: existing.splitType,
      payers: existing.payers,
      splits: existing.splits,
      notes: existing.notes,
      tags: existing.tags,
      expenseDate: existing.expenseDate,
    };

    const amount = payload.amount ?? existing.amount;
    const splitType = payload.splitType ?? existing.splitType;
    const payers = payload.payers ?? existing.payers.map((p) => ({ user: p.user.toString(), amount: p.amount }));
    const participants =
      payload.participants ??
      existing.splits.map((s) => ({
        user: s.user.toString(),
        amount: s.amount,
        percentage: s.percentage,
        shares: s.shares,
      }));

    const payerIds = payers.map((p) => (p.user.toString ? p.user.toString() : p.user));
    const participantIds = participants.map((p) => (p.user.toString ? p.user.toString() : p.user));
    this._assertAllAreMembers(group, [...new Set([...payerIds, ...participantIds])]);

    let built;
    try {
      built = this._buildPayersAndSplits({ amount, splitType, payers, participants });
    } catch (err) {
      throw ApiError.badRequest(err.message);
    }

    const update = {
      description: payload.description ?? existing.description,
      amount,
      currency: payload.currency ?? existing.currency,
      category: payload.category ?? existing.category,
      splitType,
      payers: built.payers,
      splits: built.splits,
      notes: payload.notes ?? existing.notes,
      tags: payload.tags ?? existing.tags,
      expenseDate: payload.expenseDate ?? existing.expenseDate,
      lastEditedBy: userId,
    };

    await expenseRepository.updateById(expenseId, update);

    await expenseRepository.logHistory({
      expenseId,
      groupId,
      action: 'updated',
      changedBy: userId,
      previousSnapshot,
    });

    return expenseRepository.findById(expenseId);
  }

  async deleteExpense(userId, groupId, expenseId) {
    const group = await this._getGroupOrThrow(groupId);
    const existing = await expenseRepository.findByIdRaw(expenseId);
    if (!existing || existing.isDeleted || existing.group.toString() !== groupId.toString()) {
      throw ApiError.notFound('Expense not found');
    }

    if (existing.createdBy.toString() !== userId.toString() && !group.isAdmin(userId)) {
      throw ApiError.forbidden('Only the person who added this expense or a group admin can delete it');
    }

    await expenseRepository.softDelete(expenseId);
    await expenseRepository.logHistory({
      expenseId,
      groupId,
      action: 'deleted',
      changedBy: userId,
      previousSnapshot: {
        description: existing.description,
        amount: existing.amount,
        payers: existing.payers,
        splits: existing.splits,
      },
    });

    return { message: 'Expense deleted successfully' };
  }

  async getExpenseHistory(userId, groupId, expenseId) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');
    return expenseRepository.findHistoryForExpense(expenseId);
  }

  async addComment(userId, groupId, expenseId, text) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    const expense = await expenseRepository.findByIdRaw(expenseId);
    if (!expense || expense.isDeleted || expense.group.toString() !== groupId.toString()) {
      throw ApiError.notFound('Expense not found');
    }

    const updated = await expenseRepository.addComment(expenseId, { user: userId, text });

    const notifyIds = [...new Set(expense.splits.map((s) => s.user.toString()))].filter(
      (id) => id !== userId.toString()
    );
    notificationService
      .notifyUsers(notifyIds, {
        type: 'expense_comment',
        title: `New comment on "${expense.description}"`,
        message: text.length > 100 ? `${text.slice(0, 100)}...` : text,
        relatedGroup: groupId,
        relatedExpense: expenseId,
        relatedUser: userId,
      })
      .catch((err) => logger.error(`Notification dispatch failed (expense_comment): ${err.message}`));

    return updated;
  }

  /**
   * Computes each member's net balance within the group by summing, across all
   * active expenses, (amount they paid) - (amount they owe from splits), then
   * adjusting for any recorded settlements (a settlement from A to B increases
   * A's balance and decreases B's balance, since A has paid down what they owed).
   * Positive = the group owes them money. Negative = they owe the group.
   * NOTE: This is a raw per-user net, not yet a pairwise-simplified debt graph
   * (that optimization is handled by the Debt Simplification module).
   */
  async getGroupBalances(userId, groupId) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    const [expenses, settlements] = await Promise.all([
      expenseRepository.findAllActiveForGroup(groupId),
      settlementRepository.findAllActiveForGroupRaw(groupId),
    ]);

    const balancesCents = {};
    group.members.forEach((m) => {
      balancesCents[m.user.toString()] = 0;
    });

    for (const expense of expenses) {
      for (const payer of expense.payers) {
        const id = payer.user.toString();
        balancesCents[id] = (balancesCents[id] || 0) + toCents(payer.amount);
      }
      for (const split of expense.splits) {
        const id = split.user.toString();
        balancesCents[id] = (balancesCents[id] || 0) - toCents(split.amount);
      }
    }

    for (const settlement of settlements) {
      const payerId = settlement.payer.toString();
      const payeeId = settlement.payee.toString();
      balancesCents[payerId] = (balancesCents[payerId] || 0) + toCents(settlement.amount);
      balancesCents[payeeId] = (balancesCents[payeeId] || 0) - toCents(settlement.amount);
    }

    return Object.entries(balancesCents).map(([user, cents]) => ({
      user,
      netBalance: toDecimal(cents),
    }));
  }
}

module.exports = new ExpenseService();
