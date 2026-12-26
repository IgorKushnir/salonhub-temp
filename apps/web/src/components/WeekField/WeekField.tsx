'use client';

import { WorkingHoursInput, type WorkingDay } from '@salonhub/shared/components';
import { type Messages, useTranslations } from 'next-intl';

type WeekdayKey = keyof Messages['business_hours']['weekday'];

export interface WeekFieldProps {
  value: WorkingDay[];
  onChange: (value: WorkingDay[]) => void;
  /** Whether something is wrong with a day, by its position. */
  isInvalid: (index: number) => boolean;
}

/** `WorkingHoursInput` in the language of the page. */
export function WeekField({ value, onChange, isInvalid }: WeekFieldProps) {
  const t = useTranslations('business_hours');
  const tValidation = useTranslations('validation');
  return (
    <WorkingHoursInput
      value={value}
      onChange={onChange}
      weekdayLabel={(weekday) => t(`weekday.${String(weekday) as WeekdayKey}`)}
      opensLabel={t('opens')}
      closesLabel={t('closes')}
      closedLabel={t('closed')}
      errors={value.map((_, i) => (isInvalid(i) ? tValidation('working_hours') : undefined))}
    />
  );
}
