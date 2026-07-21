const analyticsService = require('../services/analyticsService');
const catchAsync = require('../utils/catchAsync');
const ApiResponse = require('../utils/ApiResponse');

const getSpendOverTime = catchAsync(async (req, res) => {
  const granularity = req.query.granularity || 'monthly';
  const data = await analyticsService.getSpendOverTime(req.user.id, req.params.groupId, granularity);
  return new ApiResponse(200, { granularity, data }, 'Spend-over-time fetched successfully').send(res);
});

const getCategoryBreakdown = catchAsync(async (req, res) => {
  const data = await analyticsService.getCategoryBreakdown(req.user.id, req.params.groupId);
  return new ApiResponse(200, data, 'Category breakdown fetched successfully').send(res);
});

const getMonthlyTrends = catchAsync(async (req, res) => {
  const data = await analyticsService.getMonthlyTrends(req.user.id, req.params.groupId);
  return new ApiResponse(200, data, 'Monthly trends fetched successfully').send(res);
});

const getBudgetRecommendations = catchAsync(async (req, res) => {
  const recommendations = await analyticsService.getBudgetRecommendations(req.user.id, req.params.groupId);
  return new ApiResponse(200, { recommendations }, 'Budget recommendations fetched successfully').send(res);
});

const getDashboardSummary = catchAsync(async (req, res) => {
  const summary = await analyticsService.getDashboardSummary(req.user.id, req.params.groupId);
  return new ApiResponse(200, summary, 'Analytics dashboard fetched successfully').send(res);
});

module.exports = {
  getSpendOverTime,
  getCategoryBreakdown,
  getMonthlyTrends,
  getBudgetRecommendations,
  getDashboardSummary,
};
