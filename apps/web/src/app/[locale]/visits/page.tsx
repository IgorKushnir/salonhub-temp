import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { FormPage } from '@/components/FormPage';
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
    <FormPage title={t('title')}>
      <MyVisits />
    </FormPage>
  );
}
