'use client';

import type { OwnedBusinessDetails } from '@salonhub/shared';
import { InfoCard, Notice, Select, Stepper, Typography } from '@salonhub/shared/components';
import {
  useDeleteBusinessMutation,
  useEmployeesQuery,
  useMyBusinessesQuery,
  useProceduresQuery,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode, useEffect } from 'react';
import { BusinessSection } from '@/components/BusinessSection';
import { DeleteButton } from '@/components/DeleteButton';
import { Link, useRouter } from '@/i18n/navigation';
import { useBookingText } from '@/lib/booking-text';
import { useErrorMessage } from '@/lib/form-errors';

type Href = ComponentProps<typeof Link>['href'];

export function BusinessHome({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="list">
      {(business) => <Home key={business.id} business={business} />}
    </BusinessSection>
  );
}

function Home({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_home');
  const { id, name, description, location, working_hours, my_role } = business;
  const procedures = useProceduresQuery(id);
  const employees = useEmployeesQuery(id);
  const text = useBookingText(business);
  const lead = business.booking_min_lead_minutes;
  const horizon = text.horizon(business.booking_max_horizon_days);
  const manages = my_role !== 'EMPLOYEE';
  const card = (
    section:
      | 'calendar'
      | 'appointments'
      | 'clients'
      | 'procedures'
      | 'employees'
      | 'info'
      | 'location'
      | 'working_hours'
      | 'booking_settings',
    pathname: `/businesses/[business_id]/${'calendar' | 'appointments' | 'clients' | 'procedures' | 'employees' | 'info' | 'location' | 'working-hours' | 'booking-settings'}`,
    content: ReactNode,
  ) => (
    <InfoCard<Href>
      title={t(section)}
      href={{ pathname, params: { business_id: id } }}
      linkComponent={Link}
    >
      {content}
    </InfoCard>
  );
  const state = (filled: boolean, details?: string) => (
    <>
      <span className={filled ? undefined : 'text-text-secondary'}>
        {t(filled ? 'filled' : 'not_filled')}
      </span>
      {details ? <span className="mt-1 block text-sm break-words">{details}</span> : null}
    </>
  );

  return (
    <>
      <Typography variant="title-l" as="h1" className="text-center break-words">
        {name}
      </Typography>
      <Switcher business={business} />
      <Status status={business.status} />
      <div className="flex flex-col gap-4">
        {card('calendar', '/businesses/[business_id]/calendar', t('calendar_hint'))}
        {card('appointments', '/businesses/[business_id]/appointments', t('appointments_hint'))}
        {manages ? card('clients', '/businesses/[business_id]/clients', t('clients_hint')) : null}
        {card(
          'procedures',
          '/businesses/[business_id]/procedures',
          procedures.data && t('procedures_count', { count: procedures.data.length }),
        )}
        {card(
          'employees',
          '/businesses/[business_id]/employees',
          employees.data &&
            t('employees_count', {
              count: employees.data.filter((employee) => employee.is_active).length,
            }),
        )}
        {manages ? (
          <>
            {card('info', '/businesses/[business_id]/info', state(description !== null))}
            {card(
              'location',
              '/businesses/[business_id]/location',
              state(location !== null, location?.address),
            )}
            {card(
              'working_hours',
              '/businesses/[business_id]/working-hours',
              state(working_hours.length > 0),
            )}
            {card(
              'booking_settings',
              '/businesses/[business_id]/booking-settings',
              lead
                ? t('booking_limits', { lead: text.lead(lead), horizon })
                : t('booking_no_lead', { horizon }),
            )}
          </>
        ) : null}
      </div>
      {my_role === 'OWNER' ? <DeleteBusiness business={business} /> : null}
    </>
  );
}

/** Opens another business. Not shown to the owner of a single one. */
function Switcher({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_home');
  const router = useRouter();
  const list = useMyBusinessesQuery();
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = list;
  useEffect(() => {
    if (hasNextPage && !isFetching && !isFetchNextPageError) void fetchNextPage();
  }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage]);
  const others = (list.data?.pages ?? [])
    .flatMap((page) => page.items)
    .filter(({ id }) => id !== business.id);

  if (!others.length) return null;
  return (
    <Select
      aria-label={t('switch')}
      options={[business, ...others].map(({ id, name }) => ({ value: id, label: name }))}
      value={business.id}
      onChange={(business_id) => {
        if (business_id === business.id) return;
        router.push({ pathname: '/businesses/[business_id]', params: { business_id } });
      }}
    />
  );
}

const STEPS = ['DRAFT', 'PENDING_REVIEW', 'PUBLISHED'] as const;

function Status({ status }: Pick<OwnedBusinessDetails, 'status'>) {
  const t = useTranslations('business_home');
  const tStatus = useTranslations('business.status');
  if (status === 'REJECTED' || status === 'HIDDEN') {
    return (
      <Notice>
        <strong>{tStatus(status)}.</strong> {t(status === 'REJECTED' ? 'rejected' : 'hidden')}
      </Notice>
    );
  }
  return (
    <Stepper
      aria-label={t('progress')}
      steps={STEPS.map((key) => ({ key, label: tStatus(key) }))}
      current={status}
      completeLabel={t('completed')}
      className="justify-center"
    />
  );
}

function DeleteBusiness({ business: { id, name } }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_home');
  const router = useRouter();
  const remove = useDeleteBusinessMutation(id);
  const errorMessage = useErrorMessage();
  return (
    <DeleteButton
      label={t('delete')}
      title={t('delete_title')}
      text={t('delete_text', { name })}
      error={errorMessage(remove.error)}
      mutation={remove}
      onDeleted={() => router.replace('/businesses')}
    />
  );
}
