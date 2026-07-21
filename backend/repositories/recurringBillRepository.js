const RecurringBill = require('../models/RecurringBill');

const POPULATE_USER_FIELDS = 'name email avatar';

class RecurringBillRepository {
  async create(data) {
    return RecurringBill.create(data);
  }

  async findById(id) {
    return RecurringBill.findById(id)
      .populate('payers.user', POPULATE_USER_FIELDS)
      .populate('participants.user', POPULATE_USER_FIELDS)
      .populate('createdBy', POPULATE_USER_FIELDS);
  }

  async findByIdRaw(id) {
    return RecurringBill.findById(id);
  }

  async findForGroup(groupId, { includeInactive = false } = {}) {
    const filter = { group: groupId };
    if (!includeInactive) filter.isActive = true;
    return RecurringBill.find(filter)
      .sort('nextDueDate')
      .populate('payers.user', POPULATE_USER_FIELDS)
      .populate('participants.user', POPULATE_USER_FIELDS);
  }

  async updateById(id, update) {
    return RecurringBill.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  }

  async deleteById(id) {
    return RecurringBill.findByIdAndDelete(id);
  }

  /**
   * Finds all active bills that are due for generation right now (nextDueDate <= now).
   * Used by the scheduler.
   */
  async findDueForGeneration(now = new Date()) {
    return RecurringBill.find({ isActive: true, autoGenerate: true, nextDueDate: { $lte: now } });
  }

  /**
   * Finds all active bills whose reminder window has opened but no reminder
   * has been sent yet this cycle. Used by the scheduler.
   */
  async findDueForReminder() {
    return RecurringBill.find({
      isActive: true,
      reminderSentForCurrentCycle: false,
      reminderDaysBefore: { $gt: 0 },
    })
      .populate('payers.user', POPULATE_USER_FIELDS)
      .populate('participants.user', POPULATE_USER_FIELDS)
      .populate('group', 'name');
  }
}

module.exports = new RecurringBillRepository();
