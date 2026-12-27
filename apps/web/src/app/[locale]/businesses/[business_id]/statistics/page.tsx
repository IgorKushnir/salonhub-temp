import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PrivatePage } from '@/components/PrivatePage';
import { Statistics } from '@/components/Statistics';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/statistics'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'statistics');

export default async function StatisticsPage({ params }: Props) {
  const { locale, business_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('statistics');

  return (
    <PrivatePage title={t('title')} description={t('description')}>
      <Suspense>
        <Statistics business_id={business_id} />
      </Suspense>
    </PrivatePage>
  );
}
