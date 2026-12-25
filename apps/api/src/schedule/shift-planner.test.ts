import { describe, expect, it } from 'vitest';
import { appointmentsLosingShift, planShifts } from './shift-planner';

const weekdays = [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: '09:00', end: '18:00' }));
const shift = (id: string, date: string, start: string, end: string, is_manual: boolean) => ({
  id,
  date,
  start,
  end,
  is_manual,
});

describe('planShifts', () => {
  it('creates one shift per weekday of a month', () => {
    // January 2026 has 22 weekdays.
    const { create, remove } = planShifts(weekdays, [], '2026-01-01', '2026-01-31');
    expect(create).toHaveLength(22);
    expect(new Set(create.map((s) => s.date)).size).toBe(22);
    expect(create[0]).toEqual({ date: '2026-01-01', start: '09:00', end: '18:00' });
    expect(create.some((s) => s.date === '2026-01-03')).toBe(false);
    expect(remove).toEqual([]);
  });

  it('keeps manual shifts, skips identical ones and replaces outdated ones', () => {
    const existing = [
      shift('manual', '2026-01-05', '12:00', '14:00', true),
      shift('same', '2026-01-06', '09:00', '18:00', false),
      shift('old', '2026-01-07', '08:00', '12:00', false),
    ];
    const { create, remove } = planShifts(weekdays, existing, '2026-01-05', '2026-01-07');
    expect(create).toEqual([{ date: '2026-01-07', start: '09:00', end: '18:00' }]);
    expect(remove.map((s) => s.id)).toEqual(['old']);
  });
});

describe('appointmentsLosingShift', () => {
  const before = [{ date: '2026-01-06', start: '09:00', end: '18:00' }];
  // 16:30–17:30 in Kyiv.
  const appointment = {
    starts_at: new Date('2026-01-06T14:30:00Z'),
    ends_at: new Date('2026-01-06T15:30:00Z'),
  };
  const check = (after: typeof before) =>
    appointmentsLosingShift(before, after, [appointment], 'Europe/Kyiv');

  it('lists appointments in the time taken away', () => {
    expect(check([{ date: '2026-01-06', start: '09:00', end: '17:00' }])).toEqual([appointment]);
    expect(check([])).toEqual([appointment]);
    expect(check([{ date: '2026-01-06', start: '10:00', end: '17:30' }])).toEqual([]);
  });
});
