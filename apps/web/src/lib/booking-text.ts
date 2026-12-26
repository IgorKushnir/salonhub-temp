'use client';

import type { OwnedBusinessDetails } from '@salonhub/shared';
import { useTranslations } from 'next-intl';
import { useProcedureText } from '@/lib/procedure-text';

const DAY = 24 * 60;
/** The horizons the page of the settings offers. */
export const HORIZONS = ['30', '60', '90', '180', '365'] as const;

/** The limits of online booking in words. */
export function useBookingText({ currency }: Pick<OwnedBusinessDetails, 'currency'>) {
  const t = useTranslations('booking_settings');
  const { duration } = useProcedureText(currency);
  return {
    lead: (minutes: number) => {
      if (!minutes) return t('no_limit');
      return minutes % DAY ? duration(minutes) : t('days', { days: minutes / DAY });
    },
    horizon: (days: number) => {
      const known = HORIZONS.find((value) => Number(value) === days);
      return known ? t(`horizons.${known}`) : t('up_to_days', { days });
    },
  };
}
