'use client';

import { MIN_BIRTHDAY } from '@salonhub/shared';
import { useTranslations } from 'next-intl';
import { OptionalDateInput, type OptionalDateInputProps } from '@/components/OptionalDateInput';

/** Optional birthday: `null` when empty. */
export function BirthdayInput(props: Omit<OptionalDateInputProps, 'label' | 'min' | 'max'>) {
  const t = useTranslations('fields');
  return (
    <OptionalDateInput
      {...props}
      label={t('birthday')}
      min={MIN_BIRTHDAY}
      max={new Date().toISOString().slice(0, 10)}
    />
  );
}
