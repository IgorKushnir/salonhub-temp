import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { FormPage } from '@/components/FormPage';
import { LoginForm } from '@/components/LoginForm';
import { localizedAlternates } from '@/lib/seo';

export async function generateMetadata({
  params,
}: PageProps<'/[locale]/login'>): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'login' });
  return {
    title: t('title'),
    description: t('description'),
    alternates: localizedAlternates(locale, '/login'),
  };
}

export default async function LoginPage({ params }: PageProps<'/[locale]/login'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('login');

  return (
    <FormPage title={t('title')}>
      <Suspense>
        <LoginForm />
      </Suspense>
    </FormPage>
  );
}
