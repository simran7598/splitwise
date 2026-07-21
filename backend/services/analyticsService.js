const groupRepository = require('../repositories/groupRepository');
const expenseRepository = require('../repositories/expenseRepository');
const ApiError = require('../utils/ApiError');
const {
  groupByPeriod,
  groupByCategory,
  getSpendingExtremes,
  computeMonthlyTrend,
  predictNextMonthSpend,
  recommendCategoryBudgets,
} = require('../utils/analyticsEngine');

const VALID_GRANULARITIES = ['daily', 'weekly', 'monthly', 'yearly'];

class AnalyticsService {
  async _getGroupOrThrow(groupId) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    return group;
  }

  async _getActiveExpenses(userId, groupId) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');
    return expenseRepository.findAllActiveForGroup(groupId);
  }

  /**
   * Time-series spend totals bucketed by the requested granularity.
   */
  async getSpendOverTime(userId, groupId, granularity = 'monthly') {
    if (!VALID_GRANULARITIES.includes(granularity)) {
      throw ApiError.badRequest(`granularity must be one of: ${VALID_GRANULARITIES.join(', ')}`);
    }
    const expenses = await this._getActiveExpenses(userId, groupId);
    return groupByPeriod(expenses, granularity);
  }

  /**
   * Category breakdown plus the single highest/lowest spending categories -
   * powers both the pie chart and the "highest/lowest spending" callouts.
   */
  async getCategoryBreakdown(userId, groupId) {
    const expenses = await this._getActiveExpenses(userId, groupId);
    const categories = groupByCategory(expenses);
    const extremes = getSpendingExtremes(categories);
    return { categories, ...extremes };
  }

  /**
   * Month-over-month trend plus a simple, explainable next-month prediction.
   */
  async getMonthlyTrends(userId, groupId) {
    const expenses = await this._getActiveExpenses(userId, groupId);
    const monthly = groupByPeriod(expenses, 'monthly');
    const trend = computeMonthlyTrend(monthly);
    const prediction = predictNextMonthSpend(monthly);
    return { monthly, trend, prediction };
  }

  /**
   * Per-category budget recommendations based on historical monthly averages.
   */
  async getBudgetRecommendations(userId, groupId) {
    const expenses = await this._getActiveExpenses(userId, groupId);

    const byMonthMap = new Map();
    for (const expense of expenses) {
      const d = new Date(expense.expenseDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!byMonthMap.has(key)) byMonthMap.set(key, []);
      byMonthMap.get(key).push(expense);
    }
    const expensesByMonth = Array.from(byMonthMap.entries())
      .map(([period, monthExpenses]) => ({ period, expenses: monthExpenses }))
      .sort((a, b) => (a.period < b.period ? -1 : 1));

    return recommendCategoryBudgets(expensesByMonth);
  }

  /**
   * One combined payload for a dashboard view, avoiding N separate round trips.
   */
  async getDashboardSummary(userId, groupId) {
    const expenses = await this._getActiveExpenses(userId, groupId);

    const monthly = groupByPeriod(expenses, 'monthly');
    const categories = groupByCategory(expenses);
    const extremes = getSpendingExtremes(categories);
    const trend = computeMonthlyTrend(monthly);
    const prediction = predictNextMonthSpend(monthly);

    const totalSpend = expenses.reduce((sum, e) => sum + e.amount, 0);

    return {
      totalSpend: Math.round(totalSpend * 100) / 100,
      totalExpenseCount: expenses.length,
      monthly,
      categories,
      ...extremes,
      trend,
      prediction,
    };
  }
}

module.exports = new AnalyticsService();
