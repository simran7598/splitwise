const {
  groupByPeriod,
  groupByCategory,
  getSpendingExtremes,
  computeMonthlyTrend,
  predictNextMonthSpend,
  recommendCategoryBudgets,
} = require('../../utils/analyticsEngine');

describe('analyticsEngine - groupByPeriod', () => {
  const expenses = [
    { amount: 10, expenseDate: '2026-01-05T00:00:00Z' },
    { amount: 20, expenseDate: '2026-01-05T12:00:00Z' },
    { amount: 30, expenseDate: '2026-01-06T00:00:00Z' },
    { amount: 40, expenseDate: '2026-02-01T00:00:00Z' },
  ];

  it('groups by day and sums correctly', () => {
    const result = groupByPeriod(expenses, 'daily');
    expect(result).toEqual([
      { period: '2026-01-05', total: 30 },
      { period: '2026-01-06', total: 30 },
      { period: '2026-02-01', total: 40 },
    ]);
  });

  it('groups by month and sums correctly', () => {
    const result = groupByPeriod(expenses, 'monthly');
    expect(result).toEqual([
      { period: '2026-01', total: 60 },
      { period: '2026-02', total: 40 },
    ]);
  });

  it('groups by year and sums correctly', () => {
    const result = groupByPeriod(expenses, 'yearly');
    expect(result).toEqual([{ period: '2026', total: 100 }]);
  });

  it('groups by week using Monday as the week start', () => {
    const result = groupByPeriod(expenses.slice(0, 3), 'weekly');
    expect(result).toEqual([{ period: '2026-01-05', total: 60 }]);
  });

  it('returns an empty array for no expenses', () => {
    expect(groupByPeriod([], 'monthly')).toEqual([]);
  });

  it('throws for an unsupported granularity', () => {
    expect(() => groupByPeriod(expenses, 'hourly')).toThrow(/Unsupported granularity/);
  });
});

describe('analyticsEngine - groupByCategory', () => {
  it('sums per category and sorts descending', () => {
    const expenses = [
      { amount: 10, category: 'Food' },
      { amount: 50, category: 'Rent' },
      { amount: 15, category: 'Food' },
    ];
    const result = groupByCategory(expenses);
    expect(result).toEqual([
      { category: 'Rent', total: 50 },
      { category: 'Food', total: 25 },
    ]);
  });

  it('defaults missing category to "Other"', () => {
    const result = groupByCategory([{ amount: 5, category: undefined }]);
    expect(result).toEqual([{ category: 'Other', total: 5 }]);
  });
});

describe('analyticsEngine - getSpendingExtremes', () => {
  it('returns highest and lowest category', () => {
    const categoryTotals = [
      { category: 'Rent', total: 50 },
      { category: 'Food', total: 25 },
      { category: 'Fun', total: 5 },
    ];
    expect(getSpendingExtremes(categoryTotals)).toEqual({
      highest: { category: 'Rent', total: 50 },
      lowest: { category: 'Fun', total: 5 },
    });
  });

  it('returns nulls for an empty list', () => {
    expect(getSpendingExtremes([])).toEqual({ highest: null, lowest: null });
  });
});

describe('analyticsEngine - computeMonthlyTrend', () => {
  it('computes absolute and percentage change month over month', () => {
    const monthly = [
      { period: '2026-01', total: 100 },
      { period: '2026-02', total: 150 },
      { period: '2026-03', total: 120 },
    ];
    const trend = computeMonthlyTrend(monthly);
    expect(trend).toEqual([
      { period: '2026-02', change: 50, percentChange: 50 },
      { period: '2026-03', change: -30, percentChange: -20 },
    ]);
  });

  it('returns an empty array for fewer than 2 months', () => {
    expect(computeMonthlyTrend([{ period: '2026-01', total: 100 }])).toEqual([]);
  });

  it('handles a zero previous total without dividing by zero', () => {
    const trend = computeMonthlyTrend([
      { period: '2026-01', total: 0 },
      { period: '2026-02', total: 50 },
    ]);
    expect(trend[0].percentChange).toBeNull();
    expect(trend[0].change).toBe(50);
  });
});

describe('analyticsEngine - predictNextMonthSpend', () => {
  it('averages the last window and flags increasing trend', () => {
    const monthly = [
      { period: '2026-01', total: 100 },
      { period: '2026-02', total: 100 },
      { period: '2026-03', total: 100 },
      { period: '2026-04', total: 150 },
      { period: '2026-05', total: 150 },
      { period: '2026-06', total: 150 },
    ];
    const result = predictNextMonthSpend(monthly, 3);
    expect(result.predictedAmount).toBe(150);
    expect(result.trend).toBe('increasing');
    expect(result.basedOnMonths).toBe(3);
  });

  it('flags a decreasing trend', () => {
    const monthly = [
      { period: '2026-01', total: 200 },
      { period: '2026-02', total: 200 },
      { period: '2026-03', total: 100 },
      { period: '2026-04', total: 100 },
    ];
    const result = predictNextMonthSpend(monthly, 2);
    expect(result.trend).toBe('decreasing');
  });

  it('returns insufficient_data for no history', () => {
    expect(predictNextMonthSpend([])).toEqual({ predictedAmount: 0, trend: 'insufficient_data', basedOnMonths: 0 });
  });

  it('reports stable when there is not enough prior history to compare', () => {
    const monthly = [{ period: '2026-01', total: 100 }];
    const result = predictNextMonthSpend(monthly, 3);
    expect(result.trend).toBe('stable');
  });
});

describe('analyticsEngine - recommendCategoryBudgets', () => {
  it('averages per category across months and applies the buffer', () => {
    const expensesByMonth = [
      { period: '2026-01', expenses: [{ amount: 100, category: 'Rent' }, { amount: 50, category: 'Food' }] },
      { period: '2026-02', expenses: [{ amount: 100, category: 'Rent' }, { amount: 70, category: 'Food' }] },
    ];
    const result = recommendCategoryBudgets(expensesByMonth, 10);
    const rent = result.find((r) => r.category === 'Rent');
    const food = result.find((r) => r.category === 'Food');

    expect(rent.averageMonthlySpend).toBe(100);
    expect(rent.recommendedBudget).toBe(110);
    expect(food.averageMonthlySpend).toBe(60);
    expect(food.recommendedBudget).toBe(66);
  });

  it('sorts recommendations descending by recommended budget', () => {
    const expensesByMonth = [
      { period: '2026-01', expenses: [{ amount: 10, category: 'Fun' }, { amount: 100, category: 'Rent' }] },
    ];
    const result = recommendCategoryBudgets(expensesByMonth);
    expect(result[0].category).toBe('Rent');
    expect(result[1].category).toBe('Fun');
  });

  it('returns an empty array for no expense history', () => {
    expect(recommendCategoryBudgets([])).toEqual([]);
  });
});
