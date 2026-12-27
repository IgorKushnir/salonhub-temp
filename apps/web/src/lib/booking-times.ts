import { addDays, instantToLocal, monthGrid } from '@salonhub/shared';

/** The last date that can be booked. */
export const lastDate = (today: string, horizon_days: number) => addDays(today, horizon_days);

/** The dates to ask for to show the month of a date; `null` when none of them can be booked. */
export function monthPeriod(date: string, today: string, last: string) {
  const grid = monthGrid(date);
  const from = grid[0]! < today ? today : grid[0]!;
  const to = grid.at(-1)! > last ? last : grid.at(-1)!;
  return from <= to ? { from, to } : null;
}

export const DAY_PARTS = ['morning', 'day', 'evening'] as const;
export type DayPart = (typeof DAY_PARTS)[number];

/** Morning is before 12:00 and evening from 17:00. */
const partOf = (time: string): DayPart =>
  time < '12:00' ? 'morning' : time < '17:00' ? 'day' : 'evening';

/** Start times by part of the day, as the clock of the business shows them. */
export function groupTimes(starts_at: string[], timezone: string) {
  const slots = starts_at.map((value) => ({ value, label: instantToLocal(value, timezone).time }));
  return DAY_PARTS.map((part) => ({
    part,
    slots: slots.filter(({ label }) => partOf(label) === part),
  }));
}

export const isSameInstant = (a: string, b: string) => Date.parse(a) === Date.parse(b);

/**
 * Whether two zones show the same time all year. One zone can have several names, such as
 * `Europe/Kiev` and `Europe/Kyiv`, so the names cannot be compared.
 */
export function isSameClock(a: string, b: string, now: Date): boolean {
  const moments = [now, new Date(now.getTime() + 182 * 86_400_000)];
  return moments.every((moment) => {
    const [first, second] = [instantToLocal(moment, a), instantToLocal(moment, b)];
    return first.date === second.date && first.time === second.time;
  });
}
