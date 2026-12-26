import type { StaffAppointment } from '../schemas/appointment';
import type { WorkingHour } from '../schemas/business';
import type { WeeklyHour } from '../schemas/schedule';
import { addDays } from '../utils/date';
import { toMinutes } from '../utils/time';
import { instantToLocal, isoWeekday, localTimeToInstant } from '../utils/timezone';
import type { Interval } from './schedule';

const MINUTE = 60_000;
export const DAY_MIN = 24 * 60;

/**
 * When an employee works on a local date, in minutes since midnight. An empty list is a day off,
 * `null` means that nobody has saved any hours. The hours of the business limit those of the
 * employee, and replace them when the employee has none at all.
 */
export function workingPeriods(
  date: string,
  weekly_hours: WeeklyHour[],
  working_hours: Pick<WorkingHour, 'weekday' | 'opens_at' | 'closes_at' | 'is_closed'>[],
): Interval[] | null {
  if (!weekly_hours.length && !working_hours.length) return null;
  const weekday = isoWeekday(date);
  let open: Interval = { start: 0, end: DAY_MIN };
  if (working_hours.length) {
    const day = working_hours.find((hours) => hours.weekday === weekday);
    if (!day || day.is_closed || !day.opens_at || !day.closes_at) return [];
    open = { start: toMinutes(day.opens_at), end: toMinutes(day.closes_at) };
  }
  if (!weekly_hours.length) return [open];
  return weekly_hours
    .filter((hours) => hours.weekday === weekday)
    .map(({ start, end }) => ({
      start: Math.max(toMinutes(start), open.start),
      end: Math.min(toMinutes(end), open.end),
    }))
    .filter(({ start, end }) => end > start);
}

/** What a visit, or the pause after it, takes on one local date, in minutes since midnight. */
export interface VisitPart<T> extends Interval {
  visit: T;
  date: string;
  is_pause: boolean;
}

/**
 * Splits visits by local date. A part begins at its local time and is as long as it really takes,
 * so its height is right also on a day when the clock changes.
 */
export function placeVisits<
  T extends Pick<StaffAppointment, 'starts_at' | 'ends_at' | 'buffer_end_at'>,
>(visits: T[], dates: string[], timezone: string): VisitPart<T>[] {
  const midnight = (date: string) => localTimeToInstant(date, '00:00', timezone).getTime();
  const days = dates.map((date) => ({
    date,
    from: midnight(date),
    to: midnight(addDays(date, 1)),
  }));
  return visits.flatMap((visit) => {
    const starts = Date.parse(visit.starts_at);
    const ends = Date.parse(visit.ends_at);
    const free = Date.parse(visit.buffer_end_at);
    return days.flatMap(({ date, from, to }) => {
      if (starts >= to || free <= from) return [];
      const start = starts < from ? 0 : toMinutes(instantToLocal(visit.starts_at, timezone).time);
      /** Minutes of the day at an instant, counted from the beginning of the visit on this date. */
      const at = (instant: number) => {
        const passed = Math.round((instant - Math.max(starts, from)) / MINUTE);
        return Math.min(DAY_MIN, Math.max(start, start + passed));
      };
      return [
        { visit, date, start, end: at(ends), is_pause: false },
        { visit, date, start: at(ends), end: at(free), is_pause: true },
      ].filter((part) => part.end > part.start);
    });
  });
}

/**
 * Full hours that show all working time and visits. Without any working time 09:00 to 19:00 takes
 * its place, because the visits alone could leave no gap to click.
 */
export function visibleHours(periods: Interval[], parts: Interval[]): Interval {
  const all = [...(periods.length ? periods : [{ start: 9 * 60, end: 19 * 60 }]), ...parts];
  return {
    start: Math.floor(Math.min(...all.map((interval) => interval.start)) / 60),
    end: Math.ceil(Math.max(...all.map((interval) => interval.end)) / 60),
  };
}
