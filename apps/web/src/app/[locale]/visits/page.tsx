import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PrivatePage } from '@/components/PrivatePage';
import { MyVisits } from '@/components/MyVisits';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/visits'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'visits');

export default async function VisitsPage({ params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('visits');

  return (
    <PrivatePage narrow title={t('title')}>
      <MyVisits />
    </PrivatePage>
  );
}
