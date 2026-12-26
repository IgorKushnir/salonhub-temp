import { addDays, addMonths, startOfMonth, startOfWeek } from './date';
import { instantToLocal, localTimeToInstant } from './timezone';

export const PERIODS = ['all', 'today', 'tomorrow', 'week', 'month'] as const;
export type Period = (typeof PERIODS)[number];

/** Instants of a period in the time zone of the business: `from` is inclusive, `to` is not. */
export function periodRange(
  period: Period,
  timezone: string,
  now = new Date(),
): { from?: string; to?: string } {
  if (period === 'all') return {};
  const today = instantToLocal(now, timezone).date;
  const [from, to] = {
    today: [today, addDays(today, 1)],
    tomorrow: [addDays(today, 1), addDays(today, 2)],
    week: [startOfWeek(today), addDays(startOfWeek(today), 7)],
    month: [startOfMonth(today), addMonths(today, 1)],
  }[period] as [string, string];
  const midnight = (date: string) => localTimeToInstant(date, '00:00', timezone).toISOString();
  return { from: midnight(from), to: midnight(to) };
}
