'use client';

import { htmlLang } from '@salonhub/internationalization';
import type { Appointment } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { useLocale, useTranslations } from 'next-intl';
import { useErrorMessage } from '@/lib/form-errors';

/** Like `useErrorMessage`, but also tells which visits prevent a change of a person. */
export function useVisitsInTheWayMessage(namespace: 'employees' | 'clients', timeZone: string) {
  const t = useTranslations(namespace);
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  return (error: unknown): string | undefined => {
    if (!(error instanceof ApiError && error.code === 'APPOINTMENTS_IN_THE_WAY')) {
      return errorMessage(error);
    }
    const { appointments = [] } = error.data as { appointments?: Pick<Appointment, 'starts_at'>[] };
    const nearest = Math.min(...appointments.map(({ starts_at }) => Date.parse(starts_at)));
    const format = new Intl.DateTimeFormat(htmlLang[locale], {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone,
    });
    return t('visits_in_the_way', {
      count: appointments.length,
      date: appointments.length ? format.format(nearest) : '—',
    });
  };
}
