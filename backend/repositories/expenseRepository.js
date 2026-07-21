const { Expense } = require('../models/Expense');
const ExpenseHistory = require('../models/ExpenseHistory');

const POPULATE_USER_FIELDS = 'name email avatar';

class ExpenseRepository {
  async create(data) {
    return Expense.create(data);
  }

  async findById(id, { includeDeleted = false } = {}) {
    const filter = { _id: id };
    if (!includeDeleted) filter.isDeleted = false;
    return Expense.findOne(filter)
      .populate('payers.user', POPULATE_USER_FIELDS)
      .populate('splits.user', POPULATE_USER_FIELDS)
      .populate('createdBy', POPULATE_USER_FIELDS)
      .populate('lastEditedBy', POPULATE_USER_FIELDS)
      .populate('comments.user', POPULATE_USER_FIELDS);
  }

  async findByIdRaw(id) {
    return Expense.findById(id);
  }

  async findForGroup(groupId, { category, tag, from, to, page = 1, limit = 20 } = {}) {
    const filter = { group: groupId, isDeleted: false };
    if (category) filter.category = category;
    if (tag) filter.tags = tag;
    if (from || to) {
      filter.expenseDate = {};
      if (from) filter.expenseDate.$gte = new Date(from);
      if (to) filter.expenseDate.$lte = new Date(to);
    }

    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Expense.find(filter)
        .sort('-expenseDate')
        .skip(skip)
        .limit(limit)
        .populate('payers.user', POPULATE_USER_FIELDS)
        .populate('splits.user', POPULATE_USER_FIELDS)
        .populate('createdBy', POPULATE_USER_FIELDS),
      Expense.countDocuments(filter),
    ]);

    return { items, total, page: Number(page), limit: Number(limit) };
  }

  async findAllActiveForGroup(groupId) {
    return Expense.find({ group: groupId, isDeleted: false });
  }

  async updateById(id, update) {
    return Expense.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  }

  async softDelete(id) {
    return Expense.findByIdAndUpdate(id, { isDeleted: true, deletedAt: new Date() }, { new: true });
  }

  async addComment(id, comment) {
    return Expense.findByIdAndUpdate(id, { $push: { comments: comment } }, { new: true }).populate(
      'comments.user',
      POPULATE_USER_FIELDS
    );
  }

  // ---- History ----

  async logHistory({ expenseId, groupId, action, changedBy, previousSnapshot = null }) {
    return ExpenseHistory.create({
      expense: expenseId,
      group: groupId,
      action,
      changedBy,
      previousSnapshot,
    });
  }

  async findHistoryForExpense(expenseId) {
    return ExpenseHistory.find({ expense: expenseId }).sort('-createdAt').populate('changedBy', POPULATE_USER_FIELDS);
  }
}

module.exports = new ExpenseRepository();
