import { describe, expect, it } from 'vitest';
import { placeVisits, visibleHours, workingPeriods } from './calendar';

const KYIV = 'Europe/Kyiv';
const h = (hours: number) => hours * 60;

describe('workingPeriods', () => {
  // Thursday.
  const date = '2026-12-31';
  const open = (opens_at = '09:00', closes_at = '19:00') => [
    { weekday: 4, opens_at, closes_at, is_closed: false },
  ];
  const closed = [{ weekday: 4, opens_at: null, closes_at: null, is_closed: true }];
  const works = (start: string, end: string) => [{ weekday: 4, start, end }];

  it('is the shorter day of the employee', () => {
    expect(workingPeriods(date, works('12:00', '18:00'), open())).toEqual([
      { start: h(12), end: h(18) },
    ]);
  });
  it('is limited to the hours of the business', () => {
    expect(workingPeriods(date, works('07:00', '21:00'), open())).toEqual([
      { start: h(9), end: h(19) },
    ]);
    expect(workingPeriods(date, works('19:00', '21:00'), open())).toEqual([]);
  });
  it('is empty on a day off', () => {
    const monday = [{ weekday: 1, start: '09:00', end: '18:00' }];
    expect(workingPeriods(date, monday, open())).toEqual([]);
    expect(workingPeriods(date, monday, [])).toEqual([]);
  });
  it('is empty while the business is closed, also on a weekday without saved hours', () => {
    expect(workingPeriods(date, works('12:00', '18:00'), closed)).toEqual([]);
    expect(workingPeriods(date, [], closed)).toEqual([]);
    expect(workingPeriods('2027-01-01', [], open())).toEqual([]);
  });
  it('follows the business when the employee has no weekly hours', () => {
    expect(workingPeriods(date, [], open('10:00', '16:00'))).toEqual([
      { start: h(10), end: h(16) },
    ]);
  });
  it('follows the employee when the business has no hours', () => {
    expect(workingPeriods(date, works('12:00', '18:00'), [])).toEqual([
      { start: h(12), end: h(18) },
    ]);
  });
  it('is unknown without any hours', () => {
    expect(workingPeriods(date, [], [])).toBeNull();
  });
});

describe('placeVisits', () => {
  const visit = (starts_at: string, minutes: number, pause = 0) => {
    const at = (after: number) => new Date(Date.parse(starts_at) + after * 60_000).toISOString();
    return { starts_at, ends_at: at(minutes), buffer_end_at: at(minutes + pause) };
  };
  /** `[date, start, end]`, with a mark for pauses. */
  const place = (one: ReturnType<typeof visit>, dates: string[]) =>
    placeVisits([one], dates, KYIV).map(({ date, start, end, is_pause }) => [
      date.slice(5),
      start / 60,
      end / 60,
      ...(is_pause ? ['pause'] : []),
    ]);

  it('uses the time of the business and separates the pause', () => {
    // 10:00 in Kyiv.
    const one = visit('2026-03-02T08:00:00Z', 60, 30);
    expect(place(one, ['2026-03-02'])).toEqual([
      ['03-02', 10, 11],
      ['03-02', 11, 11.5, 'pause'],
    ]);
    expect(placeVisits([one], ['2026-03-02'], KYIV)[0]!.visit).toBe(one);
  });
  it('leaves out other dates', () => {
    expect(place(visit('2026-03-02T08:00:00Z', 60), ['2026-03-01', '2026-03-03'])).toEqual([]);
    // Ends exactly at midnight.
    expect(place(visit('2026-03-02T21:00:00Z', 60), ['2026-03-03'])).toEqual([]);
  });
  it('splits a visit across midnight', () => {
    expect(place(visit('2026-03-02T21:30:00Z', 60, 30), ['2026-03-02', '2026-03-03'])).toEqual([
      ['03-02', 23.5, 24],
      ['03-03', 0, 0.5],
      ['03-03', 0.5, 1, 'pause'],
    ]);
  });
  it('splits a pause across midnight', () => {
    expect(place(visit('2026-03-02T20:30:00Z', 60, 60), ['2026-03-02', '2026-03-03'])).toEqual([
      ['03-02', 22.5, 23.5],
      ['03-02', 23.5, 24, 'pause'],
      ['03-03', 0, 0.5, 'pause'],
    ]);
  });
  it('splits 48 hours of a visit and its pause', () => {
    const dates = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05'];
    expect(place(visit('2026-03-02T10:00:00Z', 1440, 1440), dates)).toEqual([
      ['03-02', 12, 24],
      ['03-03', 0, 12],
      ['03-03', 12, 24, 'pause'],
      ['03-04', 0, 12, 'pause'],
    ]);
  });
  it('keeps the real duration when clocks go back', () => {
    // 03:30 summer time. 60 minutes later it is 03:30 again.
    expect(place(visit('2026-10-25T00:30:00Z', 60, 30), ['2026-10-25'])).toEqual([
      ['10-25', 3.5, 4.5],
      ['10-25', 4.5, 5, 'pause'],
    ]);
    expect(place(visit('2026-10-25T21:30:00Z', 60), ['2026-10-25', '2026-10-26'])).toEqual([
      ['10-25', 23.5, 24],
      ['10-26', 0, 0.5],
    ]);
  });
  it('keeps the real duration when clocks go forward', () => {
    // 02:30, and 60 minutes later it is 04:30.
    expect(place(visit('2026-03-29T00:30:00Z', 60), ['2026-03-29'])).toEqual([['03-29', 2.5, 3.5]]);
    // After the change, and across the next midnight.
    expect(place(visit('2026-03-29T07:00:00Z', 60), ['2026-03-29'])).toEqual([['03-29', 10, 11]]);
    expect(place(visit('2026-03-29T20:30:00Z', 60), ['2026-03-29', '2026-03-30'])).toEqual([
      ['03-29', 23.5, 24],
      ['03-30', 0, 0.5],
    ]);
  });
});

describe('visibleHours', () => {
  it('cover the working time and the visits in full hours', () => {
    const work = { start: h(9), end: h(18.5) };
    expect(visibleHours([work], [])).toEqual({ start: 9, end: 19 });
    expect(visibleHours([work], [{ start: h(7.5), end: h(8) }])).toEqual({ start: 7, end: 19 });
    expect(visibleHours([work], [{ start: h(23.5), end: h(24) }])).toEqual({ start: 9, end: 24 });
    expect(visibleHours([{ start: h(10.25), end: h(10.5) }], [])).toEqual({ start: 10, end: 11 });
  });
  it('are at least 09:00 to 19:00 without working time', () => {
    expect(visibleHours([], [])).toEqual({ start: 9, end: 19 });
    expect(visibleHours([], [{ start: h(10), end: h(11) }])).toEqual({ start: 9, end: 19 });
    expect(visibleHours([], [{ start: h(20), end: h(21) }])).toEqual({ start: 9, end: 21 });
  });
});
