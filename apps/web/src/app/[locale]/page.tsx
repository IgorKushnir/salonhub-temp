import { routing } from '@salonhub/internationalization';
import { publicQueries } from '@salonhub/shared/queries/public';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { HOME_BUSINESSES, HomeSections } from '@/components/HomeSections';
import { localizedAlternates } from '@/lib/seo';
import { load, serverApi } from '@/lib/server-api';

// Created at the first visit, then at most five minutes old.
export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<'/[locale]'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'home' });
  return {
    title: t('title'),
    description: t('description'),
    alternates: localizedAlternates(locale, '/'),
  };
}

export default async function Home({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  // A failure of one part fails the page. Without that part it would replace the last good version.
  const [categories, newest, popular, cities] = await Promise.all([
    load(publicQueries.catalog(serverApi, locale)),
    load(publicQueries.businesses(serverApi, { sort: 'new', page_size: HOME_BUSINESSES })),
    load(publicQueries.businesses(serverApi, { page_size: HOME_BUSINESSES })),
    load(publicQueries.cities(serverApi)),
  ]);
  return (
    <HomeSections
      categories={categories}
      newest={newest.items}
      popular={popular.items}
      cities={cities}
    />
  );
}
