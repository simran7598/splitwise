const { computeSplits, validatePayers, toCents, toDecimal } = require('../../utils/moneyMath');

describe('moneyMath - computeSplits', () => {
  it('splits equally and distributes remainder cents to first participants', () => {
    const result = computeSplits('equal', 10, [{ user: 'a' }, { user: 'b' }, { user: 'c' }]);
    const amounts = result.map((r) => r.amount);
    expect(amounts.reduce((a, b) => a + b, 0)).toBeCloseTo(10, 2);
    // 1000 cents / 3 = 333 remainder 1 -> [3.34, 3.33, 3.33]
    expect(amounts).toEqual([3.34, 3.33, 3.33]);
  });

  it('splits equally with a clean division', () => {
    const result = computeSplits('equal', 100, [{ user: 'a' }, { user: 'b' }]);
    expect(result.map((r) => r.amount)).toEqual([50, 50]);
  });

  it('accepts exact splits that sum to the total', () => {
    const result = computeSplits('exact', 100, [
      { user: 'a', amount: 60 },
      { user: 'b', amount: 40 },
    ]);
    expect(result.map((r) => r.amount)).toEqual([60, 40]);
  });

  it('rejects exact splits that do not sum to the total', () => {
    expect(() =>
      computeSplits('exact', 100, [
        { user: 'a', amount: 60 },
        { user: 'b', amount: 30 },
      ])
    ).toThrow(/must sum to the total/);
  });

  it('splits by percentage and reconciles rounding', () => {
    // 33.33% / 33.33% / 33.34% of 10 -> should still sum to exactly 10
    const result = computeSplits('percentage', 10, [
      { user: 'a', percentage: 33.33 },
      { user: 'b', percentage: 33.33 },
      { user: 'c', percentage: 33.34 },
    ]);
    const amounts = result.map((r) => r.amount);
    expect(Math.round(amounts.reduce((a, b) => a + b, 0) * 100) / 100).toBe(10);
  });

  it('rejects percentages that do not sum to 100', () => {
    expect(() =>
      computeSplits('percentage', 100, [
        { user: 'a', percentage: 50 },
        { user: 'b', percentage: 40 },
      ])
    ).toThrow(/must sum to 100/);
  });

  it('splits by shares proportionally', () => {
    const result = computeSplits('shares', 90, [
      { user: 'a', shares: 1 },
      { user: 'b', shares: 2 },
    ]);
    expect(result.map((r) => r.amount)).toEqual([30, 60]);
  });

  it('handles odd-cent share splits without losing a cent', () => {
    const result = computeSplits('shares', 10, [
      { user: 'a', shares: 1 },
      { user: 'b', shares: 1 },
      { user: 'c', shares: 1 },
    ]);
    const amounts = result.map((r) => r.amount);
    expect(Math.round(amounts.reduce((a, b) => a + b, 0) * 100) / 100).toBe(10);
  });

  it('throws for zero participants', () => {
    expect(() => computeSplits('equal', 100, [])).toThrow(/at least one participant/i);
  });
});

describe('moneyMath - validatePayers', () => {
  it('passes when payer amounts sum to the total', () => {
    expect(() =>
      validatePayers(
        [
          { user: 'a', amount: 60 },
          { user: 'b', amount: 40 },
        ],
        100
      )
    ).not.toThrow();
  });

  it('throws when payer amounts do not sum to the total', () => {
    expect(() =>
      validatePayers(
        [
          { user: 'a', amount: 60 },
          { user: 'b', amount: 30 },
        ],
        100
      )
    ).toThrow(/must sum to the total expense amount/);
  });
});

describe('moneyMath - cents helpers', () => {
  it('converts between decimal and cents without drift', () => {
    expect(toCents(19.99)).toBe(1999);
    expect(toDecimal(1999)).toBe(19.99);
    expect(toDecimal(toCents(0.1) + toCents(0.2))).toBe(0.3); // classic float trap, must NOT be 0.30000000000000004
  });
});

describe('moneyMath - scaleEntriesToTotal', () => {
  const { scaleEntriesToTotal } = require('../../utils/moneyMath');

  it('rescales entries proportionally and sums exactly to the new total', () => {
    const entries = [{ user: 'a', amount: 60 }, { user: 'b', amount: 40 }];
    const result = scaleEntriesToTotal(entries, 100, 85); // e.g. converting 100 USD -> 85 EUR
    const total = result.reduce((sum, e) => sum + e.amount, 0);
    expect(Math.round(total * 100) / 100).toBe(85);
  });

  it('handles a scaling ratio that produces awkward rounding without losing a cent', () => {
    const entries = [
      { user: 'a', amount: 33.33 },
      { user: 'b', amount: 33.33 },
      { user: 'c', amount: 33.34 },
    ];
    const result = scaleEntriesToTotal(entries, 100, 91.23);
    const total = result.reduce((sum, e) => sum + e.amount, 0);
    expect(Math.round(total * 100) / 100).toBe(91.23);
  });

  it('preserves other fields on each entry', () => {
    const entries = [
      { user: 'a', amount: 50, percentage: 50 },
      { user: 'b', amount: 50, percentage: 50 },
    ];
    const result = scaleEntriesToTotal(entries, 100, 120);
    expect(result[0].user).toBe('a');
    expect(result[0].percentage).toBe(50);
    expect(result[0].amount).toBe(60);
  });

  it('is a no-op scale (1:1) when original and new totals match', () => {
    const entries = [{ user: 'a', amount: 40 }, { user: 'b', amount: 60 }];
    const result = scaleEntriesToTotal(entries, 100, 100);
    expect(result.map((e) => e.amount)).toEqual([40, 60]);
  });
});
