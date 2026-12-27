'use client';

import { htmlLang } from '@salonhub/internationalization';
import { useLocale } from 'next-intl';

/** The date is not an instant, so it is read and written in the same zone, wherever the browser is. */
const at = (date: string) => Date.parse(`${date}T00:00:00Z`);
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Local `YYYY-MM-DD` dates in words. */
export function useDateText() {
  const locale = htmlLang[useLocale()];
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
  return {
    day: (date: string) => capitalize(format({ dateStyle: 'full' }).format(at(date))),
    range: (from: string, to: string) =>
      format({ dateStyle: 'long' }).formatRange(at(from), at(to)),
    month: (date: string) =>
      capitalize(format({ month: 'long', year: 'numeric' }).format(at(date))),
    short: (date: string) => format({ day: 'numeric', month: 'short' }).format(at(date)),
    weekday: (date: string) => capitalize(format({ weekday: 'short' }).format(at(date))),
  };
}
