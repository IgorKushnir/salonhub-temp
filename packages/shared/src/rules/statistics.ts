import type { AppointmentStatus } from '../schemas/appointment';
import type { StatisticsView } from '../schemas/statistics';
import { addDays, addMonths, startOfMonth, startOfWeek } from '../utils/date';

/** Visits that are counted. Cancelled visits and no-shows are not. */
export const STATISTICS_VISIT_STATUSES: readonly AppointmentStatus[] = ['SCHEDULED', 'COMPLETED'];
/** Only a visit that took place has earned its price. */
export const STATISTICS_REVENUE_STATUS: AppointmentStatus = 'COMPLETED';
/** How many procedures and employees are listed. */
export const STATISTICS_TOP = 5;

/** Local dates of a period; every end is included. */
export interface StatisticsPeriod {
  from: string;
  to: string;
  previous_from: string;
  previous_to: string;
  /** First days of the parts: of every day of a week, of every 7 days of a month. */
  parts: string[];
}

/** The week (from Monday) or calendar month around `date`, and the one before it. */
export function statisticsPeriod(view: StatisticsView, date: string): StatisticsPeriod {
  const from = view === 'week' ? startOfWeek(date) : startOfMonth(date);
  const next = view === 'week' ? addDays(from, 7) : addMonths(from, 1);
  const step = view === 'week' ? 1 : 7;
  const parts: string[] = [];
  for (let part = from; part < next; part = addDays(part, step)) parts.push(part);
  return {
    from,
    to: addDays(next, -1),
    previous_from: view === 'week' ? addDays(from, -7) : addMonths(from, -1),
    previous_to: addDays(from, -1),
    parts,
  };
}

/** Change in whole percent. `null` when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
}
