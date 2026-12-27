import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PrivatePage } from '@/components/PrivatePage';
import { BookingSettings } from '@/components/BookingSettings';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/booking-settings'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'booking_settings');

export default async function BookingSettingsPage({ params }: Props) {
  const { locale, business_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('booking_settings');

  return (
    <PrivatePage title={t('title')} description={t('description')}>
      <BookingSettings business_id={business_id} />
    </PrivatePage>
  );
}
