'use client';

import { instantToLocal, isoWeekday, type PublicBusinessDetails } from '@salonhub/shared';
import { type Messages, useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

type WeekdayKey = keyof Messages['business_hours']['weekday'];

const WEEK = [1, 2, 3, 4, 5, 6, 7];
const MINUTE_MS = 60_000;

const everyMinute = (update: () => void) => {
  const timer = setInterval(update, MINUTE_MS);
  return () => clearInterval(timer);
};

/** The day at the business, wherever the client is; `null` in the HTML of the server. */
const useWeekday = (timezone: string) =>
  useSyncExternalStore(
    everyMinute,
    () => isoWeekday(instantToLocal(new Date(), timezone).date),
    () => null,
  );

/** Working hours of all seven days. A day that was not saved is closed. */
export function BusinessWeek({
  working_hours,
  timezone,
}: Pick<PublicBusinessDetails, 'working_hours' | 'timezone'>) {
  const t = useTranslations('public_business');
  const tHours = useTranslations('business_hours');
  const today = useWeekday(timezone);
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {WEEK.map((weekday) => {
        const day = working_hours.find((hours) => hours.weekday === weekday);
        const isToday = weekday === today;
        return (
          <li
            key={weekday}
            aria-current={isToday ? 'date' : undefined}
            className={`flex justify-between gap-4 rounded-lg px-2 py-1 ${isToday ? 'bg-primary-50 font-semibold' : ''}`}
          >
            <span>
              {tHours(`weekday.${String(weekday) as WeekdayKey}`)}
              {isToday ? ` (${t('today')})` : ''}
            </span>
            <span className="shrink-0">
              {day && !day.is_closed ? `${day.opens_at}–${day.closes_at}` : t('closed')}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
