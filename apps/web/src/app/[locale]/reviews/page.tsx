import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { MyReviews } from '@/components/MyReviews';
import { PrivatePage } from '@/components/PrivatePage';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/reviews'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'my_reviews');

export default async function Page({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('my_reviews');

  return (
    <PrivatePage narrow title={t('title')}>
      <MyReviews />
    </PrivatePage>
  );
}
