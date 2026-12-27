import { describe, expect, it } from 'vitest';
import { percentChange, statisticsPeriod } from './statistics';

describe('statisticsPeriod', () => {
  it('takes a week from Monday, split into days, and the week before', () => {
    expect(statisticsPeriod('week', '2026-01-01')).toEqual({
      from: '2025-12-29',
      to: '2026-01-04',
      previous_from: '2025-12-22',
      previous_to: '2025-12-28',
      parts: [
        '2025-12-29',
        '2025-12-30',
        '2025-12-31',
        '2026-01-01',
        '2026-01-02',
        '2026-01-03',
        '2026-01-04',
      ],
    });
  });

  it('splits a month of 31 days into 5 parts', () => {
    const period = statisticsPeriod('month', '2026-03-17');
    expect(period.from).toBe('2026-03-01');
    expect(period.to).toBe('2026-03-31');
    expect(period.parts).toEqual([
      '2026-03-01',
      '2026-03-08',
      '2026-03-15',
      '2026-03-22',
      '2026-03-29',
    ]);
    expect([period.previous_from, period.previous_to]).toEqual(['2026-02-01', '2026-02-28']);
  });

  it('splits a February of 28 days into 4 parts', () => {
    expect(statisticsPeriod('month', '2026-02-28').parts).toHaveLength(4);
  });

  it('takes December of the year before as the previous month of January', () => {
    const period = statisticsPeriod('month', '2026-01-15');
    expect([period.previous_from, period.previous_to]).toEqual(['2025-12-01', '2025-12-31']);
  });
});

describe('percentChange', () => {
  it.each([
    [1500, 1000, 50],
    [3, 4, -25],
    [0, 0, 0],
    [0, 5, -100],
    [2, 0, null],
  ])('%i after %i is %s', (current, previous, expected) => {
    expect(percentChange(current, previous)).toBe(expected);
  });
});
