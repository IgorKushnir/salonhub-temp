import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { FormPage } from '@/components/FormPage';
import { RegistrationForm } from '@/components/RegistrationForm';
import { localizedAlternates } from '@/lib/seo';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/registration'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'registration' });
  return {
    title: t('title'),
    description: t('description'),
    alternates: localizedAlternates(locale, '/registration'),
  };
}

export default async function RegistrationPage({ params }: PageProps<'/[locale]/registration'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('registration');

  return (
    <FormPage title={t('title')}>
      <Suspense>
        <RegistrationForm />
      </Suspense>
    </FormPage>
  );
}
