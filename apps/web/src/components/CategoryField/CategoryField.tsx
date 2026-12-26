'use client';

import { RadioGroup } from '@salonhub/shared/components';
import { useCatalogQuery } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { LoadFailed } from '@/components/LoadFailed';

export interface CategoryFieldProps {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** The saved category. It stays available after it is no longer offered to others. */
  saved?: string;
}

/** Choice of one main category. */
export function CategoryField({ value, onChange, error, saved }: CategoryFieldProps) {
  const t = useTranslations('business');
  const tInfo = useTranslations('business_info');
  const tFields = useTranslations('fields');
  const catalog = useCatalogQuery(useLocale());

  if (!catalog.data) {
    return catalog.isError ? (
      <LoadFailed text={t('categories_failed')} onRetry={() => void catalog.refetch()} />
    ) : null;
  }
  const options = catalog.data.map(({ id, name }) => ({ value: id, label: name }));
  if (saved && !options.some((option) => option.value === saved)) {
    options.push({ value: saved, label: tInfo('current_category') });
  }
  return (
    <RadioGroup
      label={tFields('category_id')}
      options={options}
      value={value}
      onChange={onChange}
      error={error}
      className="sm:grid-cols-2"
    />
  );
}
