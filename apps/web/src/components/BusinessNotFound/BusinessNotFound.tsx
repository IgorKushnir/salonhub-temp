'use client';

import { Typography } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { searchHref } from '@/lib/search';

/** "Not found" of a business: it does not exist or is not public. */
export function BusinessNotFound() {
  const t = useTranslations('public_business');
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-12">
      <Typography variant="title-xl">{t('not_found_title')}</Typography>
      <Typography>{t('not_found_text')}</Typography>
      <Link href={searchHref({})}>{t('find_others')}</Link>
    </main>
  );
}
