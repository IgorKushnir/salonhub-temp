import { describe, expect, it } from 'vitest';
import { type AvailabilityInput, computeAvailability, shiftsOverlap } from '../rules/schedule';
import { expectValid, ID, issues } from '../test/helpers';
import { localTimeToInstant } from '../utils/timezone';
import { CreateShiftSchema, CreateTimeOffSchema, GenerateShiftsSchema } from './schedule';

// 2026-01-06 is a Tuesday; Kyiv is UTC+2 in winter.
const TUESDAY = '2026-01-06';
const kyiv = (time: string, date = TUESDAY) => localTimeToInstant(date, time, 'Europe/Kyiv');

const input: AvailabilityInput = {
  date: TUESDAY,
  timezone: 'Europe/Kyiv',
  working_hours: [{ weekday: 2, opens_at: '09:00', closes_at: '18:00', is_closed: false }],
  shifts: [{ date: TUESDAY, start: '09:00', end: '18:00' }],
  time_off: [],
  appointments: [],
  duration_min: 60,
  buffer_after_min: 10,
  booking_min_lead_minutes: 60,
  booking_max_horizon_days: 60,
  now: new Date('2026-01-05T08:00:00Z'),
};
const slots = (extra: Partial<AvailabilityInput> = {}) =>
  computeAvailability({ ...input, ...extra });
const iso = (time: string) => kyiv(time).toISOString();

describe('schedule schemas', () => {
  it('rejects an end before the start', () => {
    const shift = { employee_id: ID, date: TUESDAY, start: '18:00', end: '09:00' };
    expect(issues(CreateShiftSchema, shift)).toEqual(['end']);
    const off = {
      employee_id: ID,
      type: 'SICK',
      starts_at: '2026-01-06T10:00:00Z',
      ends_at: '2026-01-06T09:00:00Z',
    };
    expect(issues(CreateTimeOffSchema, off)).toEqual(['ends_at']);
  });
  it('limits the generation range', () => {
    const range = (from: string, to: string) => ({ employee_id: ID, from, to });
    expectValid(GenerateShiftsSchema, range('2026-01-01', '2026-01-31'));
    expect(issues(GenerateShiftsSchema, range('2026-01-31', '2026-01-01'))).toEqual(['to']);
    expect(issues(GenerateShiftsSchema, range('2026-01-01', '2027-06-01'))).toEqual(['to']);
  });
  it('detects overlapping shifts', () => {
    const morning = { date: TUESDAY, start: '09:00', end: '13:00' };
    expect(shiftsOverlap(morning, { date: TUESDAY, start: '12:00', end: '18:00' })).toBe(true);
    expect(shiftsOverlap(morning, { date: TUESDAY, start: '13:00', end: '18:00' })).toBe(false);
    expect(shiftsOverlap(morning, { ...morning, date: '2026-01-07' })).toBe(false);
  });
});

describe('local time to instant', () => {
  it('follows the zone across clock changes', () => {
    expect(kyiv('10:00').toISOString()).toBe('2026-01-06T08:00:00.000Z');
    expect(kyiv('10:00', '2026-07-01').toISOString()).toBe('2026-07-01T07:00:00.000Z');
    // Clocks go forward at 03:00 on 2026-03-29.
    expect(kyiv('02:30', '2026-03-29').toISOString()).toBe('2026-03-29T00:30:00.000Z');
    expect(kyiv('04:30', '2026-03-29').toISOString()).toBe('2026-03-29T01:30:00.000Z');
  });
});

describe('availability', () => {
  it('offers slots that fit before closing', () => {
    const result = slots();
    expect(result[0]).toBe(iso('09:00'));
    expect(result.at(-1)).toBe(iso('17:00'));
  });

  it('is limited by opening hours', () => {
    const result = slots({ shifts: [{ date: TUESDAY, start: '08:00', end: '10:00' }] });
    expect(result).toEqual([iso('09:00')]);
    expect(slots({ working_hours: [] })).toEqual([]);
    expect(slots({ shifts: [] })).toEqual([]);
  });

  it('is blocked by a vacation covering the day', () => {
    const time_off = [{ starts_at: kyiv('00:00'), ends_at: kyiv('00:00', '2026-01-07') }];
    expect(slots({ time_off })).toEqual([]);
  });

  it('allows a slot exactly when the previous buffer ends', () => {
    const result = slots({
      appointments: [{ starts_at: kyiv('10:00'), buffer_end_at: kyiv('11:10') }],
    });
    expect(result).toContain(iso('11:10'));
    expect(result.filter((slot) => slot < iso('11:10'))).toEqual([]);
  });

  it('keeps its own buffer clear of the next appointment', () => {
    const appointments = [{ starts_at: kyiv('10:10'), buffer_end_at: kyiv('18:00') }];
    expect(slots({ appointments })).toEqual([iso('09:00')]);
    expect(slots({ appointments, buffer_after_min: 15 })).toEqual([]);
  });

  it('joins touching shifts', () => {
    const shifts = [
      { date: TUESDAY, start: '13:00', end: '18:00' },
      { date: TUESDAY, start: '09:00', end: '13:00' },
    ];
    expect(slots({ shifts })).toEqual(slots());
  });

  it('respects lead time and horizon', () => {
    expect(slots({ now: kyiv('16:00') })).toEqual([iso('17:00')]);
    expect(slots({ now: new Date('2025-10-01T00:00:00Z') })).toEqual([]);
  });
});
