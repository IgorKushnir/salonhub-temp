import { defaultWorkingWeek, type WeeklyHour } from '@salonhub/shared';
import type { WorkingDay } from '@salonhub/shared/components';

/**
 * All seven days of a saved week: a day that was not saved is closed. Without a saved week it is the
 * suggested one.
 */
export const toWeek = (
  saved: Pick<WorkingDay, 'weekday' | 'opens_at' | 'closes_at' | 'is_closed'>[],
): WorkingDay[] =>
  defaultWorkingWeek().map((suggested) => {
    const { weekday } = suggested;
    const {
      opens_at = null,
      closes_at = null,
      is_closed = true,
    } = saved.length ? (saved.find((day) => day.weekday === weekday) ?? {}) : suggested;
    return { weekday, opens_at, closes_at, is_closed };
  });

export const toWorkingDays = (hours: WeeklyHour[]): WorkingDay[] =>
  hours.map(({ weekday, start, end }) => ({
    weekday,
    opens_at: start,
    closes_at: end,
    is_closed: false,
  }));
