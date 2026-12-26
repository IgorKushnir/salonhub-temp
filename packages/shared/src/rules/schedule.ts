import type { SetWorkingHoursInput } from '../schemas/business';
import { instantToLocal, isoWeekday, localTimeToInstant } from '../utils/timezone';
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

interface DayHours {
  weekday: number;
  opens_at: string | null;
  closes_at: string | null;
  is_closed: boolean;
}

export interface AvailabilityInput {
  /** Local date to list slots for. */
  date: string;
  timezone: string;
  working_hours: DayHours[];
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

export interface StartTimesInput {
  /** Local date of the visit. */
  date: string;
  timezone: string;
  /** Busy times of the employee. They may also reach into, or belong to, the following days. */
  busy: { appointment_id: string; starts_at: string; buffer_end_at: string }[];
  duration_min: number;
  buffer_after_min: number;
  working_hours: DayHours[];
  now: Date;
  /** The visit being edited: it does not stand in its own way, and its start is always a candidate. */
  own?: { id: string; starts_at: string };
}

export interface StartTime {
  /** Local time `HH:mm`. */
  time: string;
  starts_at: string;
  /** The visit is not completely inside the business hours. Never set while no hours are saved. */
  outside_hours: boolean;
  past: boolean;
}

/**
 * Start times that staff may choose on a date: every free quarter of an hour. Unlike
 * `computeAvailability` it needs no shifts, because staff can record a visit at any free time.
 */
export function startTimes(input: StartTimesInput): StartTime[] {
  const { date, timezone, own, now } = input;
  const toInstant = (time: string) => localTimeToInstant(date, time, timezone).getTime();
  const quarters = Array.from({ length: 24 * 4 }, (_, i) => {
    const pad = (n: number) => String(n).padStart(2, '0');
    const time = `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`;
    return { time, at: toInstant(time) };
    // When the clock goes forward, some local times do not exist.
  }).filter(({ time, at }) => instantToLocal(new Date(at), timezone).time === time);
  if (own) {
    const local = instantToLocal(own.starts_at, timezone);
    const at = Date.parse(own.starts_at);
    // Online visits may start between the quarters.
    if (local.date === date && !quarters.some((quarter) => quarter.at === at)) {
      quarters.push({ time: local.time, at });
      quarters.sort((a, b) => a.at - b.at);
    }
  }

  const day = input.working_hours.find((hours) => hours.weekday === isoWeekday(date));
  const open =
    day && !day.is_closed && day.opens_at && day.closes_at
      ? { start: toInstant(day.opens_at), end: toInstant(day.closes_at) }
      : null;
  const duration = input.duration_min * MINUTE;
  const occupied = duration + input.buffer_after_min * MINUTE;
  const busy = input.busy
    .filter(({ appointment_id }) => appointment_id !== own?.id)
    .map(({ starts_at, buffer_end_at }) => ({
      start: Date.parse(starts_at),
      end: Date.parse(buffer_end_at),
    }));
  const inside = (hours: Interval, at: number) => at >= hours.start && at + duration <= hours.end;

  return quarters
    .filter(({ at }) => !busy.some(({ start, end }) => at < end && start < at + occupied))
    .map(({ time, at }) => ({
      time,
      starts_at: new Date(at).toISOString(),
      outside_hours: input.working_hours.length > 0 && !(open && inside(open, at)),
      past: at < now.getTime(),
    }));
}
