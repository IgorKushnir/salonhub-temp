'use client';

import { htmlLang } from '@salonhub/internationalization';
import { DateSchema } from '@salonhub/shared';
import { DateInput } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';

/** Kept in the form while the text is not a date, so that validation does not let it pass. */
const UNFINISHED = 'unfinished';

export interface OptionalDateInputProps {
  label: string;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  error?: string;
  min?: string;
  max?: string;
}

/** Date that may stay empty: `null` then. */
export function OptionalDateInput({ label, value, onChange, ...rest }: OptionalDateInputProps) {
  const t = useTranslations('fields');
  const locale = useLocale();
  return (
    <DateInput
      {...rest}
      label={`${label} (${t('optional').toLowerCase()})`}
      value={value && DateSchema.safeParse(value).success ? value : ''}
      onChange={(date) => {
        if (date) onChange(date);
      }}
      onInvalidChange={(invalid) => {
        if (invalid) onChange(UNFINISHED);
      }}
      onInput={(event) => {
        if ((event.target as HTMLInputElement).value === '') onChange(null);
      }}
      placeholder={t('date_placeholder')}
      calendarLabel={t('open_calendar')}
      calendarProps={{
        locale: htmlLang[locale],
        prevLabel: t('previous_month'),
        nextLabel: t('next_month'),
      }}
    />
  );
}
