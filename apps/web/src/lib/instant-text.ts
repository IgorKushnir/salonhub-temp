'use client';

import { htmlLang } from '@salonhub/internationalization';
import { useLocale } from 'next-intl';

/** A moment in words, in the given time zone or, without one, in that of the browser. */
export function useInstantText(timeZone?: string) {
  const format = new Intl.DateTimeFormat(htmlLang[useLocale()], {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone,
  });
  return (instant: string) => format.format(new Date(instant));
}
