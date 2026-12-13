import { describe, expect, it } from 'vitest';
import { addDays, addMonths, isSameMonth, monthGrid, parseISODate, startOfWeek, toISODate, weekDays } from './date';

describe('date utils', () => {
  it('round-trips ISO dates', () => {
    expect(toISODate(parseISODate('2026-12-13'))).toBe('2026-12-13');
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('adds months and returns the first of the month', () => {
    expect(addMonths('2026-12-13', 1)).toBe('2027-01-01');
    expect(addMonths('2026-01-31', -1)).toBe('2025-12-01');
  });

  it('finds the start of the week', () => {
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07'); // Sunday -> previous Monday
    expect(startOfWeek('2026-12-13', 0)).toBe('2026-12-13');
    expect(weekDays('2026-12-09')).toHaveLength(7);
    expect(weekDays('2026-12-09')[0]).toBe('2026-12-07');
  });

  it('builds a 6-week month grid starting on the configured weekday', () => {
    const grid = monthGrid('2026-12-13');
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2026-11-30');
    expect(grid[41]).toBe('2027-01-10');
    expect(grid.filter((d) => isSameMonth(d, '2026-12-01'))).toHaveLength(31);
  });
});
