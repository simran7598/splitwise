const expenseService = require('../services/expenseService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const createExpense = catchAsync(async (req, res) => {
  const expense = await expenseService.createExpense(req.user.id, req.params.groupId, req.body);
  return new ApiResponse(201, { expense }, 'Expense added successfully').send(res);
});

const listExpenses = catchAsync(async (req, res) => {
  const result = await expenseService.listExpenses(req.user.id, req.params.groupId, req.query);
  return new ApiResponse(200, result, 'Expenses fetched successfully').send(res);
});

const getExpense = catchAsync(async (req, res) => {
  const expense = await expenseService.getExpense(req.user.id, req.params.groupId, req.params.expenseId);
  return new ApiResponse(200, { expense }, 'Expense fetched successfully').send(res);
});

const updateExpense = catchAsync(async (req, res) => {
  const expense = await expenseService.updateExpense(req.user.id, req.params.groupId, req.params.expenseId, req.body);
  return new ApiResponse(200, { expense }, 'Expense updated successfully').send(res);
});

const deleteExpense = catchAsync(async (req, res) => {
  const result = await expenseService.deleteExpense(req.user.id, req.params.groupId, req.params.expenseId);
  return new ApiResponse(200, null, result.message).send(res);
});

const getExpenseHistory = catchAsync(async (req, res) => {
  const history = await expenseService.getExpenseHistory(req.user.id, req.params.groupId, req.params.expenseId);
  return new ApiResponse(200, { history }, 'Expense history fetched successfully').send(res);
});

const addComment = catchAsync(async (req, res) => {
  const expense = await expenseService.addComment(req.user.id, req.params.groupId, req.params.expenseId, req.body.text);
  return new ApiResponse(201, { expense }, 'Comment added successfully').send(res);
});

const getGroupBalances = catchAsync(async (req, res) => {
  const balances = await expenseService.getGroupBalances(req.user.id, req.params.groupId);
  return new ApiResponse(200, { balances }, 'Balances fetched successfully').send(res);
});

module.exports = {
  createExpense,
  listExpenses,
  getExpense,
  updateExpense,
  deleteExpense,
  getExpenseHistory,
  addComment,
  getGroupBalances,
};
