const { toCents, toDecimal } = require('./moneyMath');

/**
 * Groups expenses by calendar period (day/week/month/year) and sums their
 * amounts, returning a chronologically sorted array of { period, total }.
 * @param {Array<{amount: number, expenseDate: Date}>} expenses
 * @param {string} granularity - 'daily' | 'weekly' | 'monthly' | 'yearly'
 */
const groupByPeriod = (expenses, granularity) => {
  const bucketKey = (date) => {
    const d = new Date(date);
    switch (granularity) {
      case 'daily':
        return d.toISOString().slice(0, 10); // YYYY-MM-DD
      case 'weekly': {
        // ISO week: Monday-start. Normalize to the Monday of that week.
        const day = (d.getDay() + 6) % 7; // Mon=0 ... Sun=6
        const monday = new Date(d);
        monday.setDate(d.getDate() - day);
        return monday.toISOString().slice(0, 10);
      }
      case 'monthly':
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; // YYYY-MM
      case 'yearly':
        return String(d.getFullYear());
      default:
        throw new Error(`Unsupported granularity: ${granularity}`);
    }
  };

  const totalsCents = new Map();
  for (const expense of expenses) {
    const key = bucketKey(expense.expenseDate);
    totalsCents.set(key, (totalsCents.get(key) || 0) + toCents(expense.amount));
  }

  return Array.from(totalsCents.entries())
    .map(([period, cents]) => ({ period, total: toDecimal(cents) }))
    .sort((a, b) => (a.period < b.period ? -1 : 1));
};

/**
 * Sums expense amounts by category, sorted descending by total (highest spend first).
 */
const groupByCategory = (expenses) => {
  const totalsCents = new Map();
  for (const expense of expenses) {
    const key = expense.category || 'Other';
    totalsCents.set(key, (totalsCents.get(key) || 0) + toCents(expense.amount));
  }

  return Array.from(totalsCents.entries())
    .map(([category, cents]) => ({ category, total: toDecimal(cents) }))
    .sort((a, b) => b.total - a.total);
};

/**
 * Returns the single highest-total and lowest-total categories, or null for
 * each if there are no expenses at all.
 */
const getSpendingExtremes = (categoryTotals) => {
  if (categoryTotals.length === 0) return { highest: null, lowest: null };
  return {
    highest: categoryTotals[0],
    lowest: categoryTotals[categoryTotals.length - 1],
  };
};

/**
 * Computes a simple month-over-month trend: for each pair of consecutive
 * monthly totals, the absolute and percentage change.
 * @param {Array<{period: string, total: number}>} monthlyTotals - must be sorted chronologically
 */
const computeMonthlyTrend = (monthlyTotals) => {
  const trend = [];
  for (let i = 1; i < monthlyTotals.length; i++) {
    const prev = monthlyTotals[i - 1].total;
    const curr = monthlyTotals[i].total;
    const change = toDecimal(toCents(curr) - toCents(prev));
    const percentChange = prev > 0 ? Math.round((change / prev) * 10000) / 100 : null;
    trend.push({ period: monthlyTotals[i].period, change, percentChange });
  }
  return trend;
};

/**
 * Naive linear-regression-free "savings prediction": projects next month's
 * spend as the average of the last N months, and flags whether that average
 * is trending up or down versus the prior N months. This is intentionally
 * simple and transparent rather than a black-box model - the goal is a
 * directionally useful heads-up, not a precise forecast.
 * @param {Array<{period: string, total: number}>} monthlyTotals - sorted chronologically
 * @param {number} windowSize - how many recent months to average (default 3)
 */
const predictNextMonthSpend = (monthlyTotals, windowSize = 3) => {
  if (monthlyTotals.length === 0) {
    return { predictedAmount: 0, trend: 'insufficient_data', basedOnMonths: 0 };
  }

  const recent = monthlyTotals.slice(-windowSize);
  const recentAvgCents = recent.reduce((sum, m) => sum + toCents(m.total), 0) / recent.length;

  const priorWindow = monthlyTotals.slice(-windowSize * 2, -windowSize);
  let trend = 'stable';
  if (priorWindow.length > 0) {
    const priorAvgCents = priorWindow.reduce((sum, m) => sum + toCents(m.total), 0) / priorWindow.length;
    if (recentAvgCents > priorAvgCents * 1.1) trend = 'increasing';
    else if (recentAvgCents < priorAvgCents * 0.9) trend = 'decreasing';
  }

  return {
    predictedAmount: toDecimal(Math.round(recentAvgCents)),
    trend,
    basedOnMonths: recent.length,
  };
};

/**
 * Suggests a monthly budget recommendation per category based on historical
 * average spend, with a small buffer. Transparent rule-based logic (avg of
 * last N months + 10% buffer) rather than opaque ML, so the number is always
 * explainable to the user.
 */
const recommendCategoryBudgets = (expensesByMonth, bufferPercent = 10) => {
  const categoryMonthTotals = new Map(); // category -> [cents per month]

  for (const monthGroup of expensesByMonth) {
    const monthCategoryCents = new Map();
    for (const expense of monthGroup.expenses) {
      const cat = expense.category || 'Other';
      monthCategoryCents.set(cat, (monthCategoryCents.get(cat) || 0) + toCents(expense.amount));
    }
    for (const [cat, cents] of monthCategoryCents.entries()) {
      if (!categoryMonthTotals.has(cat)) categoryMonthTotals.set(cat, []);
      categoryMonthTotals.get(cat).push(cents);
    }
  }

  const recommendations = [];
  for (const [category, monthlyValues] of categoryMonthTotals.entries()) {
    const avgCents = monthlyValues.reduce((sum, c) => sum + c, 0) / monthlyValues.length;
    const recommendedCents = Math.round(avgCents * (1 + bufferPercent / 100));
    recommendations.push({
      category,
      averageMonthlySpend: toDecimal(Math.round(avgCents)),
      recommendedBudget: toDecimal(recommendedCents),
    });
  }

  return recommendations.sort((a, b) => b.recommendedBudget - a.recommendedBudget);
};

module.exports = {
  groupByPeriod,
  groupByCategory,
  getSpendingExtremes,
  computeMonthlyTrend,
  predictNextMonthSpend,
  recommendCategoryBudgets,
};
