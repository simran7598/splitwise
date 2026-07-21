const recurringBillRepository = require('../repositories/recurringBillRepository');
const groupRepository = require('../repositories/groupRepository');
const expenseService = require('./expenseService');
const notificationService = require('./notificationService');
const ApiError = require('../utils/ApiError');
const logger = require('../utils/logger');
const { computeNextDueDate, isReminderDue } = require('../utils/recurrenceCalculator');
const { sendEmail } = require('../utils/emailService');

class RecurringBillService {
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

  async createRecurringBill(userId, groupId, payload) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    const { payers, participants, interval, customIntervalDays, startDate } = payload;
    const payerIds = payers.map((p) => p.user);
    const participantIds = participants.map((p) => p.user);
    this._assertAllAreMembers(group, [...new Set([...payerIds, ...participantIds])]);

    if (interval === 'custom' && (!customIntervalDays || customIntervalDays <= 0)) {
      throw ApiError.badRequest('customIntervalDays is required and must be positive when interval is "custom"');
    }

    const start = startDate ? new Date(startDate) : new Date();

    const bill = await recurringBillRepository.create({
      ...payload,
      group: groupId,
      currency: payload.currency || group.defaultCurrency,
      startDate: start,
      nextDueDate: start,
      createdBy: userId,
    });

    return recurringBillRepository.findById(bill._id);
  }

  async listForGroup(userId, groupId, options) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');
    return recurringBillRepository.findForGroup(groupId, options);
  }

  async getById(userId, groupId, billId) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    const bill = await recurringBillRepository.findById(billId);
    if (!bill || bill.group.toString() !== groupId.toString()) throw ApiError.notFound('Recurring bill not found');
    return bill;
  }

  async updateRecurringBill(userId, groupId, billId, payload) {
    const group = await this._getGroupOrThrow(groupId);
    const existing = await recurringBillRepository.findByIdRaw(billId);
    if (!existing || existing.group.toString() !== groupId.toString()) {
      throw ApiError.notFound('Recurring bill not found');
    }
    if (existing.createdBy.toString() !== userId.toString() && !group.isAdmin(userId)) {
      throw ApiError.forbidden('Only the creator or a group admin can edit this recurring bill');
    }

    await recurringBillRepository.updateById(billId, payload);
    return recurringBillRepository.findById(billId);
  }

  async deleteRecurringBill(userId, groupId, billId) {
    const group = await this._getGroupOrThrow(groupId);
    const existing = await recurringBillRepository.findByIdRaw(billId);
    if (!existing || existing.group.toString() !== groupId.toString()) {
      throw ApiError.notFound('Recurring bill not found');
    }
    if (existing.createdBy.toString() !== userId.toString() && !group.isAdmin(userId)) {
      throw ApiError.forbidden('Only the creator or a group admin can delete this recurring bill');
    }

    await recurringBillRepository.deleteById(billId);
    return { message: 'Recurring bill deleted successfully' };
  }

  async pauseOrResume(userId, groupId, billId, isActive) {
    const group = await this._getGroupOrThrow(groupId);
    const existing = await recurringBillRepository.findByIdRaw(billId);
    if (!existing || existing.group.toString() !== groupId.toString()) {
      throw ApiError.notFound('Recurring bill not found');
    }
    if (existing.createdBy.toString() !== userId.toString() && !group.isAdmin(userId)) {
      throw ApiError.forbidden('Only the creator or a group admin can pause/resume this recurring bill');
    }

    await recurringBillRepository.updateById(billId, { isActive });
    return recurringBillRepository.findById(billId);
  }

  /**
   * Generates a real Expense from a single due recurring bill, then advances
   * its nextDueDate to the following cycle. Used both by manual
   * "generate now" requests and by the automated scheduler.
   */
  async generateExpenseFromBill(bill) {
    const expense = await expenseService.createExpense(bill.createdBy, bill.group, {
      description: bill.description,
      amount: bill.amount,
      currency: bill.currency,
      category: bill.category,
      splitType: bill.splitType,
      payers: bill.payers.map((p) => ({ user: p.user.toString(), amount: p.amount })),
      participants: bill.participants.map((p) => ({
        user: p.user.toString(),
        ...(p.amount !== undefined ? { amount: p.amount } : {}),
        ...(p.percentage !== undefined ? { percentage: p.percentage } : {}),
        ...(p.shares !== undefined ? { shares: p.shares } : {}),
      })),
      tags: ['recurring'],
      expenseDate: bill.nextDueDate,
    });

    const nextDueDate = computeNextDueDate(bill.nextDueDate, bill.interval, bill.customIntervalDays);

    await recurringBillRepository.updateById(bill._id, {
      nextDueDate,
      lastGeneratedAt: new Date(),
      reminderSentForCurrentCycle: false,
    });

    return expense;
  }

  async generateNow(userId, groupId, billId) {
    const group = await this._getGroupOrThrow(groupId);
    const bill = await recurringBillRepository.findByIdRaw(billId);
    if (!bill || bill.group.toString() !== groupId.toString()) throw ApiError.notFound('Recurring bill not found');
    if (bill.createdBy.toString() !== userId.toString() && !group.isAdmin(userId)) {
      throw ApiError.forbidden('Only the creator or a group admin can manually generate this bill');
    }

    return this.generateExpenseFromBill(bill);
  }

  /**
   * Scheduler entry point: generates expenses for every bill due right now.
   * Failures on individual bills are logged and skipped rather than aborting
   * the whole batch, so one bad bill doesn't block everyone else's.
   */
  async runDueGeneration() {
    const dueBills = await recurringBillRepository.findDueForGeneration();
    const results = { generated: 0, failed: 0 };

    for (const bill of dueBills) {
      try {
        await this.generateExpenseFromBill(bill);
        results.generated++;
      } catch (err) {
        logger.error(`Recurring bill generation failed for bill ${bill._id}: ${err.message}`);
        results.failed++;
      }
    }

    if (results.generated > 0 || results.failed > 0) {
      logger.info(`Recurring bill run: ${results.generated} generated, ${results.failed} failed`);
    }
    return results;
  }

  /**
   * Scheduler entry point: sends a reminder email to all participants of any
   * bill whose reminder window has opened, then marks it sent for this cycle.
   */
  async runDueReminders() {
    const bills = await recurringBillRepository.findDueForReminder();
    let sent = 0;

    for (const bill of bills) {
      if (!isReminderDue(bill.nextDueDate, bill.reminderDaysBefore, bill.reminderSentForCurrentCycle)) continue;

      const recipients = [...new Set(bill.participants.map((p) => p.user.email).filter(Boolean))];
      const dueDateStr = new Date(bill.nextDueDate).toLocaleDateString();

      for (const email of recipients) {
        try {
          await sendEmail({
            to: email,
            subject: `Upcoming bill: ${bill.description} due ${dueDateStr}`,
            html: `<p><strong>${bill.description}</strong> (${bill.currency} ${bill.amount}) is due on ${dueDateStr} in the group "${bill.group.name}".</p>`,
          });
        } catch (err) {
          logger.error(`Recurring bill reminder email failed for ${email}: ${err.message}`);
        }
      }

      const participantIds = bill.participants.map((p) => p.user._id);
      notificationService
        .notifyUsers(participantIds, {
          type: 'bill_reminder',
          title: `Upcoming bill: ${bill.description}`,
          message: `${bill.currency} ${bill.amount} is due on ${dueDateStr}.`,
          relatedGroup: bill.group._id,
        })
        .catch((err) => logger.error(`Notification dispatch failed (bill_reminder): ${err.message}`));

      await recurringBillRepository.updateById(bill._id, { reminderSentForCurrentCycle: true });
      sent++;
    }

    if (sent > 0) logger.info(`Recurring bill reminders sent for ${sent} bill(s)`);
    return { sent };
  }
}

module.exports = new RecurringBillService();
