import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ForBusiness } from '@/components/ForBusiness';
import { localizedAlternates } from '@/lib/seo';

type Props = PageProps<'/[locale]/for-business'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'for_business' });
  return {
    title: t('meta_title'),
    description: t('intro'),
    alternates: localizedAlternates(locale, '/for-business'),
  };
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return <ForBusiness />;
}
