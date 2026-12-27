import type { WorkingHour } from '../schemas/business';
import type { FreeDay } from '../schemas/booking';
import type { WeeklyHour } from '../schemas/schedule';
import { addDays } from '../utils/date';
import { formatMinutes } from '../utils/time';
import { instantToLocal } from '../utils/timezone';
import { workingPeriods } from './calendar';
import { type AvailabilityInput, computeAvailability } from './schedule';

/** Upcoming online visits one client can have in one business. */
export const MAX_UPCOMING_ONLINE_VISITS = 5;

export interface FreeDaysInput extends Omit<
  AvailabilityInput,
  'date' | 'shifts' | 'working_hours' | 'step_min'
> {
  /** Local dates, both inclusive. */
  from: string;
  to: string;
  weekly_hours: WeeklyHour[];
  working_hours: Pick<WorkingHour, 'weekday' | 'opens_at' | 'closes_at' | 'is_closed'>[];
}

/**
 * The times clients can book one employee at, by local date. Until shifts can be managed, the
 * working time comes from the weekly hours. A business without any saved hours offers nothing.
 */
export function freeDays({ from, to, weekly_hours, ...input }: FreeDaysInput): FreeDay[] {
  const days: FreeDay[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const shifts = (workingPeriods(date, weekly_hours, input.working_hours) ?? []).map(
      ({ start, end }) => ({ date, start: formatMinutes(start), end: formatMinutes(end) }),
    );
    // When the clock goes back, an hour repeats. Its times are offered once.
    const seen = new Set<string>();
    const starts_at = computeAvailability({ ...input, date, shifts }).filter((instant) => {
      const { time } = instantToLocal(instant, input.timezone);
      return !seen.has(time) && seen.add(time);
    });
    if (starts_at.length) days.push({ date, starts_at });
  }
  return days;
}
