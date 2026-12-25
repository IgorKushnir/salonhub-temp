'use client';

import { htmlLang } from '@salonhub/internationalization';
import { DateSchema, MIN_BIRTHDAY } from '@salonhub/shared';
import { DateInput } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';

/** Kept in the form while the text is not a date, so that validation does not let it pass. */
const UNFINISHED = 'unfinished';

interface BirthdayInputProps {
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  error?: string;
}

/** Optional birthday: `null` when empty. */
export function BirthdayInput({ value, onChange, error }: BirthdayInputProps) {
  const t = useTranslations('fields');
  const locale = useLocale();
  return (
    <DateInput
      label={`${t('birthday')} (${t('optional').toLowerCase()})`}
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
      min={MIN_BIRTHDAY}
      max={new Date().toISOString().slice(0, 10)}
      error={error}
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
