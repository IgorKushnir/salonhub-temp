'use client';

import type { BookingOptions, ClientAppointment } from '@salonhub/shared';
import { Typography } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useSignedIn } from '@/lib/session';
import { BookingSummary } from './BookingSummary';
import { StepHeading } from './StepHeading';

/** The booked visit, with the price, time and duration that were stored. */
export function Confirmation({
  options,
  visit,
}: {
  options: BookingOptions;
  visit: ClientAppointment;
}) {
  const t = useTranslations('booking');
  // A guest has no account, so there is no list of their visits.
  const signedIn = useSignedIn();
  const { business, employees } = options;
  const employee = employees.find(({ id }) => id === visit.employee_id) ?? null;
  // The visit stores an amount, 0 when it is free. Whether it is the lowest one is known only from
  // the procedure.
  const price_type =
    visit.price === 0
      ? 'FREE'
      : employee?.price_type === 'FROM' && employee.price === visit.price
        ? 'FROM'
        : 'FIXED';
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
      <StepHeading as="h1">{t('booked_title')}</StepHeading>
      <BookingSummary
        options={options}
        employee={employee}
        starts_at={visit.starts_at}
        terms={{ price: visit.price, price_type, duration_min: visit.duration_min }}
      />
      <Typography>{t('booked_changes')}</Typography>
      {signedIn ? <Link href="/visits">{t('to_visits')}</Link> : null}
      <Link href={{ pathname: '/business/[slug]', params: { slug: business.slug } }}>
        {t('to_business')}
      </Link>
    </main>
  );
}
