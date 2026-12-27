import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PrivatePage } from '@/components/PrivatePage';
import { VisitCalendar } from '@/components/VisitCalendar';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/calendar'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'calendar');

export default async function CalendarPage({ params }: Props) {
  const { locale, business_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('calendar');

  return (
    <PrivatePage title={t('title')}>
      <Suspense>
        <VisitCalendar business_id={business_id} />
      </Suspense>
    </PrivatePage>
  );
}
