'use client';

import { Typography } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useCategories } from '@/components/CategoriesProvider';
import { Link } from '@/i18n/navigation';
import { resultsTitle, searchHref } from '@/lib/search';

/** "Not found" of a list: an empty or unknown city, or an unknown category. */
export function NoBusinesses() {
  const t = useTranslations('salons');
  const tSite = useTranslations('site');
  const params = useParams();
  // Only a category that exists has a page for the whole country.
  const category = useCategories().find(({ slug }) => slug === params.category);
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-12">
      <Typography variant="title-xl">{t('empty_title')}</Typography>
      <Typography>{t('empty_text')}</Typography>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {category ? (
          <li>
            <Link href={searchHref({ category: category.slug })}>
              {resultsTitle(t, { category: category.name })}
            </Link>
          </li>
        ) : null}
        <li>
          <Link href={searchHref({})}>{tSite('all_businesses')}</Link>
        </li>
        <li>
          <Link href="/businesses/new">{tSite('add_business')}</Link>
        </li>
      </ul>
    </main>
  );
}
