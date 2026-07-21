const paymentService = require('../services/paymentService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const createStripeRechargeIntent = catchAsync(async (req, res) => {
  const result = await paymentService.createStripeRechargeIntent(req.user.id, req.params.groupId, req.body);
  return new ApiResponse(201, result, 'Stripe payment intent created').send(res);
});

const createStripeSettlementIntent = catchAsync(async (req, res) => {
  const result = await paymentService.createStripeSettlementIntent(req.user.id, req.params.groupId, req.body);
  return new ApiResponse(201, result, 'Stripe settlement payment intent created').send(res);
});

const createRazorpayRechargeOrder = catchAsync(async (req, res) => {
  const result = await paymentService.createRazorpayRechargeOrder(req.user.id, req.params.groupId, req.body);
  return new ApiResponse(201, result, 'Razorpay order created').send(res);
});

const createRazorpaySettlementOrder = catchAsync(async (req, res) => {
  const result = await paymentService.createRazorpaySettlementOrder(req.user.id, req.params.groupId, req.body);
  return new ApiResponse(201, result, 'Razorpay settlement order created').send(res);
});

const verifyRazorpayPayment = catchAsync(async (req, res) => {
  const payment = await paymentService.verifyRazorpayPayment(req.user.id, req.body);
  return new ApiResponse(200, { payment }, 'Payment verified successfully').send(res);
});

const listPayments = catchAsync(async (req, res) => {
  const result = await paymentService.listPayments(req.user.id, req.params.groupId, req.query);
  return new ApiResponse(200, result, 'Payments fetched successfully').send(res);
});

module.exports = {
  createStripeRechargeIntent,
  createStripeSettlementIntent,
  createRazorpayRechargeOrder,
  createRazorpaySettlementOrder,
  verifyRazorpayPayment,
  listPayments,
};
