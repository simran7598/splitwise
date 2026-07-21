const { toCents, toDecimal } = require('./moneyMath');

/**
 * Given a list of net balances for a group ([{ user, netBalance }], where
 * positive = the group owes them, negative = they owe the group), computes
 * the minimum-transaction set of payments that settles everyone up.
 *
 * Greedy algorithm: repeatedly match the largest creditor with the largest
 * debtor, settle the smaller of the two amounts, and repeat. This is the
 * standard approach for minimizing settlement transaction count (it does not
 * always achieve the theoretical minimum in adversarial cases, but is optimal
 * or near-optimal in practice and runs in O(n^2 log n) for typical group sizes).
 *
 * @param {Array<{user: string, netBalance: number}>} balances
 * @returns {Array<{from: string, to: string, amount: number}>} minimal transactions
 */
const simplifyDebts = (balances) => {
  const EPSILON_CENTS = 1; // ignore balances under 1 cent (rounding dust)

  // Work in integer cents internally to avoid floating point drift
  let creditors = balances
    .map((b) => ({ user: b.user, cents: toCents(b.netBalance) }))
    .filter((b) => b.cents > EPSILON_CENTS);

  let debtors = balances
    .map((b) => ({ user: b.user, cents: -toCents(b.netBalance) })) // store as positive "amount owed"
    .filter((b) => b.cents > EPSILON_CENTS);

  const transactions = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort((a, b) => b.cents - a.cents);
    debtors.sort((a, b) => b.cents - a.cents);

    const topCreditor = creditors[0];
    const topDebtor = debtors[0];

    const settleAmount = Math.min(topCreditor.cents, topDebtor.cents);

    if (settleAmount > EPSILON_CENTS) {
      transactions.push({
        from: topDebtor.user,
        to: topCreditor.user,
        amount: toDecimal(settleAmount),
      });
    }

    topCreditor.cents -= settleAmount;
    topDebtor.cents -= settleAmount;

    creditors = creditors.filter((c) => c.cents > EPSILON_CENTS);
    debtors = debtors.filter((d) => d.cents > EPSILON_CENTS);
  }

  return transactions;
};

module.exports = { simplifyDebts };
