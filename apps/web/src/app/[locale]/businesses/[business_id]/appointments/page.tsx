import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { FormPage } from '@/components/FormPage';
import { VisitList } from '@/components/VisitList';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/appointments'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'appointments');

export default async function VisitsPage({ params }: Props) {
  const { locale, business_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('appointments');

  return (
    <FormPage title={t('title')} wide>
      <Suspense>
        <VisitList business_id={business_id} />
      </Suspense>
    </FormPage>
  );
}
