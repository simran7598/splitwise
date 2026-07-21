const { simplifyDebts } = require('../../utils/debtSimplifier');

describe('debtSimplifier - simplifyDebts', () => {
  it('returns no transactions when everyone is already settled', () => {
    const result = simplifyDebts([
      { user: 'a', netBalance: 0 },
      { user: 'b', netBalance: 0 },
    ]);
    expect(result).toEqual([]);
  });

  it('handles the simplest two-person case', () => {
    const result = simplifyDebts([
      { user: 'a', netBalance: 50 },
      { user: 'b', netBalance: -50 },
    ]);
    expect(result).toEqual([{ from: 'b', to: 'a', amount: 50 }]);
  });

  it('minimizes transactions for a three-person cycle-like scenario', () => {
    // a is owed 30, b is owed 20, c owes 50 total
    // Naive pairwise settlement would need multiple transactions; the
    // simplified graph should settle it in exactly 2 transactions (c -> a, c -> b)
    const result = simplifyDebts([
      { user: 'a', netBalance: 30 },
      { user: 'b', netBalance: 20 },
      { user: 'c', netBalance: -50 },
    ]);
    expect(result).toHaveLength(2);
    const total = result.reduce((sum, t) => sum + t.amount, 0);
    expect(total).toBe(50);
    expect(result.every((t) => t.from === 'c')).toBe(true);
  });

  it('handles a classic 4-person scenario with fewer transactions than pairwise debts', () => {
    // a owes 10, b owes 20, c is owed 5, d is owed 25
    const result = simplifyDebts([
      { user: 'a', netBalance: -10 },
      { user: 'b', netBalance: -20 },
      { user: 'c', netBalance: 5 },
      { user: 'd', netBalance: 25 },
    ]);
    // Total debt = 30, total credit = 30, should resolve in at most 3 transactions
    expect(result.length).toBeLessThanOrEqual(3);
    const total = result.reduce((sum, t) => sum + t.amount, 0);
    expect(total).toBe(30);

    // Verify the transactions actually net out to the original balances
    const net = {};
    ['a', 'b', 'c', 'd'].forEach((u) => (net[u] = 0));
    result.forEach((t) => {
      net[t.from] -= t.amount;
      net[t.to] += t.amount;
    });
    expect(net.a).toBe(-10);
    expect(net.b).toBe(-20);
    expect(net.c).toBe(5);
    expect(net.d).toBe(25);
  });

  it('ignores sub-cent rounding dust and does not produce a phantom transaction', () => {
    const result = simplifyDebts([
      { user: 'a', netBalance: 0.001 },
      { user: 'b', netBalance: -0.001 },
    ]);
    expect(result).toEqual([]);
  });

  it('produces transactions that always sum to zero net movement (conservation of money)', () => {
    const balances = [
      { user: 'a', netBalance: 43.5 },
      { user: 'b', netBalance: -12.25 },
      { user: 'c', netBalance: -31.25 },
    ];
    const result = simplifyDebts(balances);
    const net = {};
    balances.forEach((b) => (net[b.user] = 0));
    result.forEach((t) => {
      net[t.from] -= t.amount;
      net[t.to] += t.amount;
    });
    balances.forEach((b) => {
      expect(Math.round(net[b.user] * 100) / 100).toBe(b.netBalance);
    });
  });
});
