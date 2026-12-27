import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PrivatePage } from '@/components/PrivatePage';
import { ReminderSettings } from '@/components/ReminderSettings';
import { privateMetadata } from '@/lib/seo';

type Props = PageProps<'/[locale]/businesses/[business_id]/appointment-reminders'>;

export const generateMetadata = ({ params }: Props): Promise<Metadata> =>
  privateMetadata(params, 'appointment_reminders');

export default async function AppointmentRemindersPage({ params }: Props) {
  const { locale, business_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations('appointment_reminders');

  return (
    <PrivatePage title={t('title')}>
      <ReminderSettings business_id={business_id} />
    </PrivatePage>
  );
}
