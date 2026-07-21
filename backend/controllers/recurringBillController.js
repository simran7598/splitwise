const recurringBillService = require('../services/recurringBillService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const createRecurringBill = catchAsync(async (req, res) => {
  const bill = await recurringBillService.createRecurringBill(req.user.id, req.params.groupId, req.body);
  return new ApiResponse(201, { bill }, 'Recurring bill created successfully').send(res);
});

const listRecurringBills = catchAsync(async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true';
  const bills = await recurringBillService.listForGroup(req.user.id, req.params.groupId, { includeInactive });
  return new ApiResponse(200, { bills }, 'Recurring bills fetched successfully').send(res);
});

const getRecurringBill = catchAsync(async (req, res) => {
  const bill = await recurringBillService.getById(req.user.id, req.params.groupId, req.params.billId);
  return new ApiResponse(200, { bill }, 'Recurring bill fetched successfully').send(res);
});

const updateRecurringBill = catchAsync(async (req, res) => {
  const bill = await recurringBillService.updateRecurringBill(req.user.id, req.params.groupId, req.params.billId, req.body);
  return new ApiResponse(200, { bill }, 'Recurring bill updated successfully').send(res);
});

const deleteRecurringBill = catchAsync(async (req, res) => {
  const result = await recurringBillService.deleteRecurringBill(req.user.id, req.params.groupId, req.params.billId);
  return new ApiResponse(200, null, result.message).send(res);
});

const setActiveStatus = catchAsync(async (req, res) => {
  const bill = await recurringBillService.pauseOrResume(req.user.id, req.params.groupId, req.params.billId, req.body.isActive);
  return new ApiResponse(200, { bill }, `Recurring bill ${req.body.isActive ? 'resumed' : 'paused'} successfully`).send(res);
});

const generateNow = catchAsync(async (req, res) => {
  const expense = await recurringBillService.generateNow(req.user.id, req.params.groupId, req.params.billId);
  return new ApiResponse(201, { expense }, 'Expense generated from recurring bill successfully').send(res);
});

module.exports = {
  createRecurringBill,
  listRecurringBills,
  getRecurringBill,
  updateRecurringBill,
  deleteRecurringBill,
  setActiveStatus,
  generateNow,
};
