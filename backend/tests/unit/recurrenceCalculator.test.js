const { computeNextDueDate, isReminderDue } = require('../../utils/recurrenceCalculator');

describe('recurrenceCalculator - computeNextDueDate', () => {
  it('adds 7 days for weekly', () => {
    const next = computeNextDueDate(new Date('2026-01-01T00:00:00Z'), 'weekly');
    expect(next.toISOString().slice(0, 10)).toBe('2026-01-08');
  });

  it('adds one month for monthly on a normal day', () => {
    const next = computeNextDueDate(new Date('2026-03-15T00:00:00Z'), 'monthly');
    expect(next.toISOString().slice(0, 10)).toBe('2026-04-15');
  });

  it('clamps Jan 31 -> Feb 28 for monthly in a non-leap year', () => {
    const next = computeNextDueDate(new Date('2026-01-31T00:00:00Z'), 'monthly');
    expect(next.toISOString().slice(0, 10)).toBe('2026-02-28');
  });

  it('clamps Jan 31 -> Feb 29 for monthly in a leap year', () => {
    const next = computeNextDueDate(new Date('2028-01-31T00:00:00Z'), 'monthly');
    expect(next.toISOString().slice(0, 10)).toBe('2028-02-29');
  });

  it('adds one year for yearly, preserving month and day', () => {
    const next = computeNextDueDate(new Date('2026-06-15T00:00:00Z'), 'yearly');
    expect(next.toISOString().slice(0, 10)).toBe('2027-06-15');
  });

  it('clamps Feb 29 -> Feb 28 for yearly landing on a non-leap year', () => {
    const next = computeNextDueDate(new Date('2028-02-29T00:00:00Z'), 'yearly');
    expect(next.toISOString().slice(0, 10)).toBe('2029-02-28');
  });

  it('adds the custom number of days', () => {
    const next = computeNextDueDate(new Date('2026-01-01T00:00:00Z'), 'custom', 10);
    expect(next.toISOString().slice(0, 10)).toBe('2026-01-11');
  });

  it('throws for custom interval without a positive day count', () => {
    expect(() => computeNextDueDate(new Date('2026-01-01'), 'custom', 0)).toThrow(/positive number/);
  });

  it('throws for an unsupported interval', () => {
    expect(() => computeNextDueDate(new Date('2026-01-01'), 'daily')).toThrow(/Unsupported recurrence interval/);
  });
});

describe('recurrenceCalculator - isReminderDue', () => {
  it('returns true when now falls within the reminder window', () => {
    const nextDue = new Date('2026-01-10T00:00:00Z');
    const now = new Date('2026-01-08T00:00:00Z'); // 2 days before, reminder set for 3 days before
    expect(isReminderDue(nextDue, 3, false, now)).toBe(true);
  });

  it('returns false when now is before the reminder window', () => {
    const nextDue = new Date('2026-01-10T00:00:00Z');
    const now = new Date('2026-01-05T00:00:00Z');
    expect(isReminderDue(nextDue, 3, false, now)).toBe(false);
  });

  it('returns false when the due date has already passed', () => {
    const nextDue = new Date('2026-01-10T00:00:00Z');
    const now = new Date('2026-01-11T00:00:00Z');
    expect(isReminderDue(nextDue, 3, false, now)).toBe(false);
  });

  it('returns false if a reminder was already sent this cycle', () => {
    const nextDue = new Date('2026-01-10T00:00:00Z');
    const now = new Date('2026-01-08T00:00:00Z');
    expect(isReminderDue(nextDue, 3, true, now)).toBe(false);
  });

  it('returns false when reminderDaysBefore is zero or falsy', () => {
    const nextDue = new Date('2026-01-10T00:00:00Z');
    const now = new Date('2026-01-09T00:00:00Z');
    expect(isReminderDue(nextDue, 0, false, now)).toBe(false);
  });
});
