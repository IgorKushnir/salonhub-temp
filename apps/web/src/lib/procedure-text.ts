'use client';

import { type Currency, formatMoney, type StaffProcedure } from '@salonhub/shared';
import { useTranslations } from 'next-intl';

/** Duration and price of a procedure in the language of the page. */
export function useProcedureText(currency: Currency) {
  const t = useTranslations('procedures');
  const duration = (total: number) => {
    const [hours, minutes] = [Math.floor(total / 60), total % 60];
    return [hours ? t('hours', { hours }) : '', minutes ? t('minutes', { minutes }) : '']
      .filter(Boolean)
      .join(' ');
  };
  const price = ({ price_type, price }: Pick<StaffProcedure, 'price_type' | 'price'>) => {
    if (price_type === 'FREE' || price === null) return t('free');
    const amount = formatMoney(price, currency);
    return price_type === 'FROM' ? t('from', { amount }) : amount;
  };
  return { duration, price };
}
