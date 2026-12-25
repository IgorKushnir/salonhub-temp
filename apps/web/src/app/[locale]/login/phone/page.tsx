import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { FormPage } from '@/components/FormPage';
import { PhoneLogin } from '@/components/PhoneLogin';
import { localizedAlternates } from '@/lib/seo';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/login/phone'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'phone_login' });
  return {
    title: t('title'),
    description: t('description'),
    alternates: localizedAlternates(locale, '/login/phone'),
  };
}

export default async function PhoneLoginPage({ params }: PageProps<'/[locale]/login/phone'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('phone_login');

  return (
    <FormPage title={t('title')}>
      <Suspense>
        <PhoneLogin />
      </Suspense>
    </FormPage>
  );
}
