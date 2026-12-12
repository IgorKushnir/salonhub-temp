import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { localizedAlternates } from '@/lib/seo';

const cityName = (slug: string) => slug.charAt(0).toUpperCase() + slug.slice(1);

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/[city]/salons'>): Promise<Metadata> {
  const { locale, city } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'salons' });
  return {
    title: t('title', { city: cityName(city) }),
    description: t('description', { city: cityName(city) }),
    alternates: localizedAlternates(locale, { pathname: '/[city]/salons', params: { city } }),
  };
}

export default async function SalonsPage({ params }: PageProps<'/[locale]/[city]/salons'>) {
  const { locale, city } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('salons');

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-3xl font-bold text-text-primary">{t('title', { city: cityName(city) })}</h1>
      <p className="mt-2 text-text-secondary">{t('description', { city: cityName(city) })}</p>
    </main>
  );
}
