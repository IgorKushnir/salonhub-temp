import { describe, expect, it } from 'vitest';
import { ID, ID2 } from '../test/helpers';
import { localTimeToInstant } from '../utils/timezone';
import { startTimes, type StartTimesInput } from './schedule';

// 2026-01-06 is a Tuesday; Kyiv is UTC+2 in winter.
const TUESDAY = '2026-01-06';
const kyiv = (time: string, date = TUESDAY) =>
  localTimeToInstant(date, time, 'Europe/Kyiv').toISOString();
const busy = (start: string, end: string, date = TUESDAY, appointment_id = ID) => ({
  appointment_id,
  starts_at: kyiv(start, date),
  buffer_end_at: kyiv(end, date),
});

const input: StartTimesInput = {
  date: TUESDAY,
  timezone: 'Europe/Kyiv',
  busy: [],
  duration_min: 60,
  buffer_after_min: 0,
  working_hours: [{ weekday: 2, opens_at: '09:00', closes_at: '18:00', is_closed: false }],
  now: new Date('2026-01-05T08:00:00Z'),
};
const options = (extra: Partial<StartTimesInput> = {}) => startTimes({ ...input, ...extra });
const times = (extra: Partial<StartTimesInput> = {}) => options(extra).map(({ time }) => time);
const marked = (extra: Partial<StartTimesInput> = {}) =>
  options(extra).filter(({ outside_hours }) => outside_hours);

describe('startTimes', () => {
  it('offers every quarter of a free day as an instant', () => {
    const all = options();
    expect(all).toHaveLength(96);
    expect(all.find(({ time }) => time === '10:00')?.starts_at).toBe('2026-01-06T08:00:00.000Z');
  });

  it('leaves out what overlaps another visit', () => {
    const free = times({ busy: [busy('10:00', '11:10')] });
    expect(free).toEqual(expect.arrayContaining(['09:00', '11:15']));
    const between = free.filter((time) => time > '09:00' && time < '11:15');
    expect(between).toEqual([]);
  });

  it('keeps the pause before the next visit', () => {
    const free = times({ busy: [busy('12:00', '13:00')], buffer_after_min: 10 });
    expect(free).toContain('10:45');
    expect(free).not.toContain('11:00');
  });

  it('marks times that are not completely inside the business hours', () => {
    const outside = marked().map(({ time }) => time);
    expect(outside).toEqual(expect.arrayContaining(['08:45', '17:15', '23:45']));
    expect(outside).not.toContain('09:00');
    expect(outside).not.toContain('17:00');
  });

  it('offers and marks all times of a closed day', () => {
    const closed = { weekday: 2, opens_at: null, closes_at: null, is_closed: true };
    expect(marked({ working_hours: [closed] })).toHaveLength(96);
    // The week is saved, but without this day.
    expect(marked({ working_hours: [{ ...input.working_hours[0]!, weekday: 3 }] })).toHaveLength(
      96,
    );
  });

  it('marks nothing while the business has no hours', () => {
    expect(marked({ working_hours: [] })).toEqual([]);
  });

  it('marks the past', () => {
    const past = options({ now: new Date(kyiv('10:00')) }).filter((option) => option.past);
    expect(past.at(-1)?.time).toBe('09:45');
  });

  it('respects visits that cross midnight on either side', () => {
    const overnight = {
      appointment_id: ID,
      starts_at: kyiv('23:30', '2026-01-05'),
      buffer_end_at: kyiv('00:30'),
    };
    expect(times({ busy: [overnight] })[0]).toBe('00:30');
    // The first visit of the next day.
    const next = busy('00:15', '01:00', '2026-01-07');
    expect(times({ busy: [next] }).at(-1)).toBe('23:15');
    expect(times().at(-1)).toBe('23:45');
  });

  it('leaves out the hour that does not exist in spring', () => {
    const free = options({ date: '2026-03-29' });
    expect(free).toHaveLength(92);
    const nearby = free.filter(({ time }) => time > '02:30' && time < '04:15');
    expect(nearby.map(({ time, starts_at }) => [time, starts_at])).toEqual([
      ['02:45', '2026-03-29T00:45:00.000Z'],
      ['04:00', '2026-03-29T01:00:00.000Z'],
    ]);
  });

  it('offers each time once in autumn, when an hour repeats', () => {
    const free = options({ date: '2026-10-25' });
    expect(new Set(free.map(({ time }) => time)).size).toBe(96);
    expect(free).toHaveLength(96);
    const instants = free.map(({ starts_at }) => starts_at);
    expect([...instants].sort()).toEqual(instants);
  });

  it('keeps the own time of an edited visit', () => {
    const own = { id: ID, starts_at: kyiv('10:00') };
    const visits = [busy('10:00', '11:00'), busy('11:15', '12:15', TUESDAY, ID2)];
    const free = times({ busy: visits, own });
    expect(free).toEqual(expect.arrayContaining(['10:00', '10:15']));
    expect(free).not.toContain('10:30');
  });

  it('adds an own time between the quarters, in order and only on its date', () => {
    const own = { id: ID, starts_at: kyiv('10:05') };
    const free = times({ own });
    expect(free.slice(40, 43)).toEqual(['10:00', '10:05', '10:15']);
    expect(times({ own, date: '2026-01-07' })).not.toContain('10:05');
  });
});
