import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { BusinessReviewList } from '@/components/BusinessReviewList';
import { PrivatePage } from '@/components/PrivatePage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/reviews'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'business_reviews');

export default async function BusinessReviewsPage({ params }: Props) {
  const { locale, business_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('business_reviews');

  return (
    <PrivatePage title={t('title')} description={t('description')}>
      <BusinessReviewList business_id={business_id} />
    </PrivatePage>
  );
}
