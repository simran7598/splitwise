const INTERVALS = ['weekly', 'monthly', 'yearly', 'custom'];

/**
 * Computes the next due date given a current due date and a recurrence interval.
 * Handles month/year-length edge cases (e.g. Jan 31 -> Feb 28/29) by clamping
 * to the last valid day of the resulting month rather than overflowing.
 * @param {Date} currentDueDate
 * @param {string} interval - 'weekly' | 'monthly' | 'yearly' | 'custom'
 * @param {number} [customIntervalDays] - required when interval === 'custom'
 */
const computeNextDueDate = (currentDueDate, interval, customIntervalDays) => {
  const date = new Date(currentDueDate);

  switch (interval) {
    case 'weekly':
      date.setDate(date.getDate() + 7);
      return date;

    case 'monthly': {
      const originalDay = date.getDate();
      date.setDate(1); // avoid month-rollover surprises while adding the month
      date.setMonth(date.getMonth() + 1);
      const daysInTargetMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      date.setDate(Math.min(originalDay, daysInTargetMonth));
      return date;
    }

    case 'yearly': {
      const originalDay = date.getDate();
      const originalMonth = date.getMonth();
      date.setDate(1);
      date.setFullYear(date.getFullYear() + 1);
      date.setMonth(originalMonth);
      const daysInTargetMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      date.setDate(Math.min(originalDay, daysInTargetMonth));
      return date;
    }

    case 'custom': {
      if (!customIntervalDays || customIntervalDays <= 0) {
        throw new Error('customIntervalDays must be a positive number for custom intervals');
      }
      date.setDate(date.getDate() + customIntervalDays);
      return date;
    }

    default:
      throw new Error(`Unsupported recurrence interval: ${interval}`);
  }
};

/**
 * Returns true if a reminder should be sent now, given the next due date,
 * how many days before to remind, and whether one was already sent this cycle.
 */
const isReminderDue = (nextDueDate, reminderDaysBefore, alreadySent, now = new Date()) => {
  if (alreadySent || !reminderDaysBefore || reminderDaysBefore <= 0) return false;
  const reminderDate = new Date(nextDueDate);
  reminderDate.setDate(reminderDate.getDate() - reminderDaysBefore);
  return now >= reminderDate && now < new Date(nextDueDate);
};

module.exports = { INTERVALS, computeNextDueDate, isReminderDue };
