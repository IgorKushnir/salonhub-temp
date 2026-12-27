import { describe, expect, it } from 'vitest';
import { ID } from '../test/helpers';
import { instantToLocal, localTimeToInstant } from '../utils/timezone';
import { freeDays, type FreeDaysInput } from './booking';

// 2026-01-06 is a Tuesday; Kyiv is UTC+2 in winter.
const TUESDAY = '2026-01-06';
const kyiv = (time: string, date = TUESDAY) => localTimeToInstant(date, time, 'Europe/Kyiv');
const weekday = (day: number, start: string, end: string) => ({ weekday: day, start, end });
const visit = (start: string, end: string, date = TUESDAY) => ({
  employee_id: ID,
  starts_at: kyiv(start, date),
  buffer_end_at: kyiv(end, date),
  status: 'SCHEDULED' as const,
});
const open = (day: number, opens_at = '09:00', closes_at = '18:00', is_closed = false) => ({
  weekday: day,
  opens_at,
  closes_at,
  is_closed,
});

const input: FreeDaysInput = {
  from: TUESDAY,
  to: TUESDAY,
  timezone: 'Europe/Kyiv',
  weekly_hours: [weekday(2, '09:00', '13:00')],
  working_hours: [1, 2, 3, 4, 5, 6, 7].map((day) => open(day)),
  time_off: [],
  appointments: [],
  duration_min: 60,
  buffer_after_min: 0,
  booking_min_lead_minutes: 0,
  booking_max_horizon_days: 60,
  now: new Date('2026-01-01T08:00:00Z'),
};
const days = (extra: Partial<FreeDaysInput> = {}) => freeDays({ ...input, ...extra });
const times = (extra: Partial<FreeDaysInput> = {}) =>
  days(extra).flatMap(({ starts_at }) =>
    starts_at.map((instant) => instantToLocal(instant, 'Europe/Kyiv').time),
  );

describe('freeDays', () => {
  it('starts again right after a visit', () => {
    const appointments = [visit('10:00', '11:10')];
    expect(times({ appointments })).toEqual(['09:00', '11:10', '11:25', '11:40', '11:55']);
    // The pause of 09:00 would reach into the visit.
    expect(times({ appointments, buffer_after_min: 5 })).not.toContain('09:00');
  });

  it('keeps to the hours of the business', () => {
    const weekly_hours = [weekday(2, '08:00', '10:15')];
    expect(times({ weekly_hours })).toEqual(['09:00', '09:15']);
    expect(times({ working_hours: [] })).toEqual([]);
    expect(times({ working_hours: [open(2, '09:00', '18:00', true)] })).toEqual([]);
  });

  it('offers nothing on days off, but the business hours when no week was saved', () => {
    const week = { from: '2026-01-05', to: '2026-01-11' };
    expect(days(week).map(({ date }) => date)).toEqual([TUESDAY]);
    const all = days({ ...week, weekly_hours: [] });
    expect(all).toHaveLength(7);
    expect(all[0]!.starts_at[0]).toBe('2026-01-05T07:00:00.000Z');
  });

  it('leaves out whatever touches time off', () => {
    const time_off = [{ starts_at: kyiv('10:30'), ends_at: kyiv('12:00') }].map((period) => ({
      ...period,
      employee_id: ID,
    }));
    expect(times({ time_off })).toEqual(['09:00', '09:15', '09:30', '12:00']);
  });

  it('keeps the lead time and the horizon', () => {
    const now = kyiv('08:00');
    expect(times({ now, booking_min_lead_minutes: 180 })[0]).toBe('11:00');
    const week = { from: TUESDAY, to: '2026-01-12', weekly_hours: [] };
    const last = days({ ...week, now, booking_max_horizon_days: 3 }).at(-1)!;
    expect(last.date <= '2026-01-09').toBe(true);
  });

  it('offers no time that does not exist when the clock goes forward', () => {
    // On 2026-03-29 the hour from 03:00 to 04:00 is skipped.
    const date = '2026-03-29';
    const free = times({
      from: date,
      to: date,
      now: new Date('2026-03-20T08:00:00Z'),
      weekly_hours: [weekday(7, '01:00', '06:00')],
      working_hours: [open(7, '00:00', '23:00')],
      duration_min: 30,
    });
    expect(free).toEqual(expect.arrayContaining(['02:45', '04:00']));
    expect(free.filter((time) => time.startsWith('03'))).toEqual([]);
    expect(new Set(free).size).toBe(free.length);
  });

  it('offers no time twice when the clock goes back', () => {
    // On 2026-10-25 the hour from 03:00 to 04:00 repeats.
    const date = '2026-10-25';
    const free = times({
      from: date,
      to: date,
      now: new Date('2026-10-20T08:00:00Z'),
      weekly_hours: [weekday(7, '01:00', '06:00')],
      working_hours: [open(7, '00:00', '23:00')],
      duration_min: 30,
    });
    expect(free.filter((time) => time.startsWith('03'))).toEqual([
      '03:00',
      '03:15',
      '03:30',
      '03:45',
    ]);
    expect(new Set(free).size).toBe(free.length);
  });
});
