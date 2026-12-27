import { routing } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound, permanentRedirect } from 'next/navigation';
import { BookingPage } from '@/components/BookingPage';
import { getPathname } from '@/i18n/navigation';
import { readBooking, writeBooking } from '@/lib/booking-address';
import { loadBookingOptions } from '@/lib/public-business';

// What can be booked changes at any time.
export const dynamic = 'force-dynamic';

type Props = PageProps<'/[locale]/business/[slug]/book/[procedure_id]'>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug, procedure_id } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const [t, { business, procedure }] = await Promise.all([
    getTranslations({ locale, namespace: 'booking' }),
    loadBookingOptions(slug, procedure_id),
  ]);
  return {
    title: t('meta_title', { procedure: procedure.name, business: business.name }),
    robots: { index: false },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { locale, slug, procedure_id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const options = await loadBookingOptions(slug, procedure_id);
  const current = options.business.slug;
  if (current !== slug) {
    // An earlier address of the business. The choice in it stays.
    const query = await searchParams;
    const choice = readBooking(
      { get: (name) => [query[name]].flat()[0] ?? null },
      options.employees,
    );
    const href = {
      pathname: '/business/[slug]/book/[procedure_id]' as const,
      params: { slug: current, procedure_id },
    };
    permanentRedirect(getPathname({ locale, href }) + writeBooking(choice));
  }
  return <BookingPage options={options} />;
}
