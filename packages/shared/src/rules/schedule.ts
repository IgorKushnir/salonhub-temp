import type { SetWorkingHoursInput } from '../schemas/business';
import { isoWeekday, localTimeToInstant } from '../utils/timezone';
import { isWithinBookingWindow } from './business';

const MINUTE = 60_000;

/** Suggested hours of a business that has none yet: Monday to Friday 09:00–19:00. */
export function defaultWorkingWeek(): SetWorkingHoursInput['days'] {
  return [1, 2, 3, 4, 5, 6, 7].map((weekday) =>
    weekday <= 5
      ? { weekday, opens_at: '09:00', closes_at: '19:00', is_closed: false }
      : { weekday, opens_at: null, closes_at: null, is_closed: true },
  );
}

/** Whether two shifts of one employee overlap. Touching shifts do not. */
export function shiftsOverlap(
  a: { date: string; start: string; end: string },
  b: { date: string; start: string; end: string },
): boolean {
  return a.date === b.date && a.start < b.end && b.start < a.end;
}

export interface Interval {
  start: number;
  end: number;
}

/** Sorts intervals and joins the ones that touch or overlap. */
function mergeIntervals(intervals: Interval[]): Interval[] {
  const merged: Interval[] = [];
  for (const { start, end } of [...intervals].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && start <= last.end) last.end = Math.max(last.end, end);
    else if (end > start) merged.push({ start, end });
  }
  return merged;
}

/** Removes `holes` from `from`. */
export function subtractIntervals(from: Interval[], holes: Interval[]): Interval[] {
  return holes.reduce(
    (rest, hole) =>
      rest
        .flatMap(({ start, end }) => [
          { start, end: Math.min(end, hole.start) },
          { start: Math.max(start, hole.end), end },
        ])
        .filter(({ start, end }) => end > start),
    from,
  );
}

export interface AvailabilityInput {
  /** Local date to list slots for. */
  date: string;
  timezone: string;
  working_hours: {
    weekday: number;
    opens_at: string | null;
    closes_at: string | null;
    is_closed: boolean;
  }[];
  /** One employee's shifts, time off and non-cancelled appointments. Other dates are ignored. */
  shifts: { date: string; start: string; end: string }[];
  time_off: { starts_at: Date | string; ends_at: Date | string }[];
  appointments: { starts_at: Date | string; buffer_end_at: Date | string }[];
  duration_min: number;
  buffer_after_min: number;
  booking_min_lead_minutes: number;
  booking_max_horizon_days: number;
  now: Date;
  /** Distance between offered starts, counted from the beginning of each free period. */
  step_min?: number;
}

/**
 * Start times (ISO instants) one employee can be booked at on a date:
 * working hours ∩ shifts − time off − appointments with their buffers, inside the booking window.
 */
export function computeAvailability(input: AvailabilityInput): string[] {
  const { date, timezone, now, step_min = 15 } = input;
  const toInstant = (time: string) => localTimeToInstant(date, time, timezone).getTime();
  const time = (value: Date | string) => new Date(value).getTime();

  const day = input.working_hours.find((hours) => hours.weekday === isoWeekday(date));
  if (!day || day.is_closed || !day.opens_at || !day.closes_at) return [];
  const opens = toInstant(day.opens_at);
  const closes = toInstant(day.closes_at);

  const working = mergeIntervals(
    input.shifts
      .filter((shift) => shift.date === date)
      .map((shift) => ({
        start: Math.max(toInstant(shift.start), opens),
        end: Math.min(toInstant(shift.end), closes),
      })),
  );
  const busy = input.appointments.map((a) => ({
    start: time(a.starts_at),
    end: time(a.buffer_end_at),
  }));
  const free = subtractIntervals(working, [
    ...input.time_off.map((off) => ({ start: time(off.starts_at), end: time(off.ends_at) })),
    ...busy,
  ]);

  const duration = input.duration_min * MINUTE;
  const occupied = duration + input.buffer_after_min * MINUTE;
  const slots: string[] = [];
  for (const { start, end } of free) {
    for (let slot = start; slot + duration <= end; slot += step_min * MINUTE) {
      // The buffer may run past closing time, but not into the next appointment.
      const collides = busy.some((b) => slot < b.end && b.start < slot + occupied);
      if (!collides && isWithinBookingWindow(new Date(slot), input, now)) {
        slots.push(new Date(slot).toISOString());
      }
    }
  }
  return slots;
}
