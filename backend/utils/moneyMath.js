/**
 * All split math is done in integer cents to avoid floating-point drift,
 * then converted back to decimal currency amounts.
 */

const toCents = (amount) => Math.round(amount * 100);
const toDecimal = (cents) => Math.round(cents) / 100;

/**
 * Distributes `totalCents` across `n` participants as evenly as possible,
 * assigning the leftover remainder (in cents) to the first participants
 * so the parts always sum exactly to totalCents.
 */
const distributeEvenly = (totalCents, n) => {
  const base = Math.floor(totalCents / n);
  const remainder = totalCents - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
};

/**
 * Given an array of raw (possibly rounded) cent values that should sum to
 * totalCents but might be off by a few cents due to percentage/share rounding,
 * nudges the largest share(s) to absorb the difference.
 */
const reconcileRounding = (partsCents, totalCents) => {
  const sum = partsCents.reduce((a, b) => a + b, 0);
  let diff = totalCents - sum;
  if (diff === 0) return partsCents;

  const result = [...partsCents];
  // Sort indices by value descending so the largest share(s) absorb the diff
  const order = result.map((v, i) => i).sort((a, b) => result[b] - result[a]);
  let idx = 0;
  while (diff !== 0) {
    const i = order[idx % order.length];
    result[i] += diff > 0 ? 1 : -1;
    diff += diff > 0 ? -1 : 1;
    idx++;
  }
  return result;
};

/**
 * Computes each participant's owed share for a given split type.
 * @param {string} splitType - 'equal' | 'exact' | 'percentage' | 'shares'
 * @param {number} totalAmount - total expense amount (decimal currency)
 * @param {Array} participants - [{ user, amount?, percentage?, shares? }]
 * @returns {Array} [{ user, amount }] with amounts summing exactly to totalAmount
 */
const computeSplits = (splitType, totalAmount, participants) => {
  const totalCents = toCents(totalAmount);
  const n = participants.length;

  if (n === 0) {
    throw new Error('At least one participant is required to split an expense');
  }

  let partsCents;

  switch (splitType) {
    case 'equal': {
      partsCents = distributeEvenly(totalCents, n);
      break;
    }
    case 'exact': {
      partsCents = participants.map((p) => toCents(p.amount));
      const sum = partsCents.reduce((a, b) => a + b, 0);
      if (sum !== totalCents) {
        throw new Error(`Exact split amounts (${toDecimal(sum)}) must sum to the total amount (${totalAmount})`);
      }
      break;
    }
    case 'percentage': {
      const totalPercentage = participants.reduce((sum, p) => sum + Number(p.percentage), 0);
      if (Math.abs(totalPercentage - 100) > 0.01) {
        throw new Error(`Percentages must sum to 100 (got ${totalPercentage})`);
      }
      const raw = participants.map((p) => Math.round((totalCents * Number(p.percentage)) / 100));
      partsCents = reconcileRounding(raw, totalCents);
      break;
    }
    case 'shares': {
      const totalShares = participants.reduce((sum, p) => sum + Number(p.shares), 0);
      if (totalShares <= 0) {
        throw new Error('Total shares must be greater than zero');
      }
      const raw = participants.map((p) => Math.round((totalCents * Number(p.shares)) / totalShares));
      partsCents = reconcileRounding(raw, totalCents);
      break;
    }
    default:
      throw new Error(`Unsupported split type: ${splitType}`);
  }

  return participants.map((p, i) => ({
    user: p.user,
    amount: toDecimal(partsCents[i]),
    ...(p.percentage !== undefined ? { percentage: Number(p.percentage) } : {}),
    ...(p.shares !== undefined ? { shares: Number(p.shares) } : {}),
  }));
};

/**
 * Validates that the sum of multiple payers' contributions matches the total amount.
 */
const validatePayers = (payers, totalAmount) => {
  const totalCents = toCents(totalAmount);
  const sumCents = payers.reduce((sum, p) => sum + toCents(p.amount), 0);
  if (sumCents !== totalCents) {
    throw new Error(`Payer amounts (${toDecimal(sumCents)}) must sum to the total expense amount (${totalAmount})`);
  }
};

/**
 * Proportionally rescales a list of { ...fields, amount } entries from an
 * original total to a new total (e.g. after a currency conversion), while
 * guaranteeing the rescaled amounts sum EXACTLY to newTotal - any rounding
 * remainder is reconciled onto the largest entries rather than left to drift.
 * @param {Array<{amount: number}>} entries
 * @param {number} originalTotal
 * @param {number} newTotal
 */
const scaleEntriesToTotal = (entries, originalTotal, newTotal) => {
  const scaleFactor = originalTotal > 0 ? newTotal / originalTotal : 1;
  const cents = entries.map((e) => Math.round(toCents(e.amount) * scaleFactor));
  const targetCents = toCents(newTotal);
  const reconciled = reconcileRounding(cents, targetCents);
  return entries.map((e, i) => ({ ...e, amount: toDecimal(reconciled[i]) }));
};

module.exports = {
  toCents,
  toDecimal,
  computeSplits,
  validatePayers,
  distributeEvenly,
  reconcileRounding,
  scaleEntriesToTotal,
};
