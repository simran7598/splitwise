const debtService = require('../services/debtService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const getSimplifiedDebts = catchAsync(async (req, res) => {
  const result = await debtService.getSimplifiedDebts(req.user.id, req.params.groupId);
  return new ApiResponse(200, result, 'Simplified debts calculated successfully').send(res);
});

const recordSettlement = catchAsync(async (req, res) => {
  const settlement = await debtService.recordSettlement(req.user.id, req.params.groupId, req.body);
  return new ApiResponse(201, { settlement }, 'Settlement recorded successfully').send(res);
});

const listSettlements = catchAsync(async (req, res) => {
  const settlements = await debtService.listSettlements(req.user.id, req.params.groupId);
  return new ApiResponse(200, { settlements }, 'Settlements fetched successfully').send(res);
});

module.exports = { getSimplifiedDebts, recordSettlement, listSettlements };
