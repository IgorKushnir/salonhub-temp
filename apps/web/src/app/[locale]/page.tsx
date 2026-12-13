import { Button } from '@salonhub/shared/components';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@salonhub/internationalization';
import { Link } from '@/i18n/navigation';

export default async function Home({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('home');

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-4xl font-bold text-primary">{t('title')}</h1>
      <p className="mt-2 text-text-secondary">{t('subtitle')}</p>
      <div className="mt-6 flex gap-3">
        <Button>{t('primaryAction')}</Button>
        <Button variant="secondary-bold">{t('secondaryAction')}</Button>
      </div>
      <Link
        href={{ pathname: '/[city]/salons', params: { city: 'kyiv' } }}
        className="mt-6 inline-block"
      >
        {t('browse')}
      </Link>
    </main>
  );
}
