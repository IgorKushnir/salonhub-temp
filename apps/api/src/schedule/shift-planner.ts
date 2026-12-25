import { type Interval, isoWeekday, localTimeToInstant, subtractIntervals } from '@salonhub/shared';

interface ShiftTimes {
  date: string;
  start: string;
  end: string;
}
interface StoredShift extends ShiftTimes {
  id: string;
  is_manual: boolean;
}

/** Every `YYYY-MM-DD` from `from` to `to`, inclusive. */
export function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let day = Date.parse(from); day <= Date.parse(to); day += 86_400_000) {
    dates.push(new Date(day).toISOString().slice(0, 10));
  }
  return dates;
}

/**
 * Turns a weekly template into shifts. A date with a manual shift is left alone; previously
 * generated shifts that no longer match the template are replaced.
 */
export function planShifts(
  templates: { weekday: number; start: string; end: string }[],
  existing: StoredShift[],
  from: string,
  to: string,
): { create: ShiftTimes[]; remove: StoredShift[] } {
  const manual = new Set(existing.filter((shift) => shift.is_manual).map((shift) => shift.date));
  const key = ({ date, start, end }: ShiftTimes) => `${date} ${start} ${end}`;
  const wanted = datesBetween(from, to)
    .filter((date) => !manual.has(date))
    .flatMap((date) =>
      templates
        .filter((template) => template.weekday === isoWeekday(date))
        .map(({ start, end }) => ({ date, start, end })),
    );
  const generated = existing.filter((shift) => !manual.has(shift.date));
  const wantedKeys = new Set(wanted.map(key));
  const existingKeys = new Set(generated.map(key));
  return {
    create: wanted.filter((shift) => !existingKeys.has(key(shift))),
    remove: generated.filter((shift) => !wantedKeys.has(key(shift))),
  };
}

/** Appointments standing in working time that a schedule change would take away. */
export function appointmentsLosingShift<T extends { starts_at: Date; ends_at: Date }>(
  before: ShiftTimes[],
  after: ShiftTimes[],
  appointments: T[],
  timezone: string,
): T[] {
  const toInterval = ({ date, start, end }: ShiftTimes): Interval => ({
    start: localTimeToInstant(date, start, timezone).getTime(),
    end: localTimeToInstant(date, end, timezone).getTime(),
  });
  const lost = subtractIntervals(before.map(toInterval), after.map(toInterval));
  return appointments.filter((appointment) =>
    lost.some(
      ({ start, end }) =>
        appointment.starts_at.getTime() < end && start < appointment.ends_at.getTime(),
    ),
  );
}
