'use client';

import { htmlLang } from '@salonhub/internationalization';
import { formatMoney, type OwnedBusinessDetails, type StaffAppointment } from '@salonhub/shared';
import { useLocale, useTranslations } from 'next-intl';

interface Name {
  first_name: string;
  last_name: string | null;
}

export const fullName = ({ first_name, last_name }: Name) =>
  [first_name, last_name].filter(Boolean).join(' ');

/** Names, times and prices of visits. Times are those of the business, wherever the browser is. */
export function useVisitText({ timezone }: Pick<OwnedBusinessDetails, 'timezone'>) {
  const t = useTranslations('appointments');
  const tProcedures = useTranslations('procedures');
  const format = new Intl.DateTimeFormat(htmlLang[useLocale()], {
    dateStyle: 'medium',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: timezone,
  });
  return {
    client: (client: StaffAppointment['client']) =>
      client.is_deleted ? t('deleted_client') : fullName(client),
    creator: (creator: NonNullable<StaffAppointment['creator']>) =>
      creator.is_deleted ? t('deleted_user') : fullName(creator),
    date: (instant: string) => format.format(Date.parse(instant)),
    range: ({ starts_at, ends_at }: Pick<StaffAppointment, 'starts_at' | 'ends_at'>) =>
      format.formatRange(Date.parse(starts_at), Date.parse(ends_at)),
    price: ({ price, currency }: Pick<StaffAppointment, 'price' | 'currency'>) =>
      price ? formatMoney(price, currency) : tProcedures('free'),
  };
}
