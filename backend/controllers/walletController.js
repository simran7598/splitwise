const walletService = require('../services/walletService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const getWallet = catchAsync(async (req, res) => {
  const wallet = await walletService.getWallet(req.user.id, req.params.groupId);
  return new ApiResponse(200, { wallet }, 'Wallet fetched successfully').send(res);
});

const listTransactions = catchAsync(async (req, res) => {
  const result = await walletService.listTransactions(req.user.id, req.params.groupId, req.query);
  return new ApiResponse(200, result, 'Wallet transactions fetched successfully').send(res);
});

const manualRecharge = catchAsync(async (req, res) => {
  const wallet = await walletService.manualRecharge(req.user.id, req.params.groupId, req.body);
  return new ApiResponse(201, { wallet }, 'Wallet recharged successfully').send(res);
});

const withdraw = catchAsync(async (req, res) => {
  const wallet = await walletService.withdraw(req.user.id, req.params.groupId, req.body);
  return new ApiResponse(200, { wallet }, 'Withdrawal recorded successfully').send(res);
});

module.exports = { getWallet, listTransactions, manualRecharge, withdraw };
