'use client';

import { type OwnedBusinessDetails, minutesToOffset } from '@salonhub/shared';
import {
  InfoCard,
  ReminderHomeCard,
  Select,
  Typography,
  Icon,
  type IconName,
} from '@salonhub/shared/components';
import {
  useDeleteBusinessMutation,
  useDiscountsQuery,
  useEmployeesQuery,
  useMyBusinessesQuery,
  useProceduresQuery,
  useReminderSettingsQuery,
  useUnansweredReviewsQuery,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode, useEffect } from 'react';
import { BusinessApproval } from '@/components/BusinessApproval';
import { BusinessSection } from '@/components/BusinessSection';
import { DeleteButton } from '@/components/DeleteButton';
import { Link, useRouter } from '@/i18n/navigation';
import { useBookingText } from '@/lib/booking-text';

type Href = ComponentProps<typeof Link>['href'];

const ICONS = {
  calendar: 'calendar',
  appointments: 'check',
  clients: 'users',
  statistics: 'chart',
  procedures: 'tag',
  employees: 'users',
  info: 'briefcase',
  location: 'pin',
  working_hours: 'clock',
  booking_settings: 'calendar',
  discounts: 'percent',
  reviews: 'chat',
} as const satisfies Record<string, IconName>;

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
      | 'statistics'
      | 'procedures'
      | 'employees'
      | 'info'
      | 'location'
      | 'working_hours'
      | 'booking_settings'
      | 'discounts'
      | 'reviews',
    pathname: `/businesses/[business_id]/${'calendar' | 'appointments' | 'clients' | 'statistics' | 'procedures' | 'employees' | 'info' | 'location' | 'working-hours' | 'booking-settings' | 'discounts' | 'appointment-reminders' | 'reviews'}`,
    content: ReactNode,
  ) => (
    <InfoCard<Href>
      title={t(section)}
      icon={<Icon name={ICONS[section]} />}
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
      <header className="flex flex-wrap items-center justify-between gap-4">
        <Typography variant="title-xl" as="h1" className="min-w-0 break-words">
          {name}
        </Typography>
        <Switcher business={business} />
      </header>
      <BusinessApproval business={business} />
      {manages ? (
        <Group title={t('group_general')}>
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
        </Group>
      ) : null}
      <Group title={t('group_team')}>
        {card(
          'employees',
          '/businesses/[business_id]/employees',
          employees.data &&
            t('employees_count', {
              count: employees.data.filter((employee) => employee.is_active).length,
            }),
        )}
        {card(
          'procedures',
          '/businesses/[business_id]/procedures',
          procedures.data && t('procedures_count', { count: procedures.data.length }),
        )}
        {manages
          ? card(
              'discounts',
              '/businesses/[business_id]/discounts',
              <DiscountsCount business_id={id} />,
            )
          : null}
      </Group>
      <Group title={t('group_visits')}>
        {card('calendar', '/businesses/[business_id]/calendar', t('calendar_hint'))}
        {card('appointments', '/businesses/[business_id]/appointments', t('appointments_hint'))}
        {manages ? (
          <>
            {card('clients', '/businesses/[business_id]/clients', t('clients_hint'))}
            {card('statistics', '/businesses/[business_id]/statistics', t('statistics_hint'))}
            {card(
              'booking_settings',
              '/businesses/[business_id]/booking-settings',
              lead
                ? t('booking_limits', { lead: text.lead(lead), horizon })
                : t('booking_no_lead', { horizon }),
            )}
            <RemindersCard business_id={id} />
            {card('reviews', '/businesses/[business_id]/reviews', <Waiting business_id={id} />)}
          </>
        ) : null}
      </Group>
      {my_role === 'OWNER' ? <DeleteBusiness business={business} /> : null}
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <Typography variant="title-s" as="h2">
        {title}
      </Typography>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

/** Whether visit reminders are on, and the first one. Owner and managers only. */
function RemindersCard({ business_id }: { business_id: string }) {
  const t = useTranslations('business_home');
  const tReminders = useTranslations('appointment_reminders');
  const settings = useReminderSettingsQuery(business_id);
  const first = settings.data?.offsets[0];
  const offset = first === undefined ? null : minutesToOffset(first);
  return (
    <ReminderHomeCard<Href>
      title={t('reminders')}
      href={{
        pathname: '/businesses/[business_id]/appointment-reminders',
        params: { business_id },
      }}
      linkComponent={Link}
      enabled={offset !== null}
      onText={
        offset &&
        t('reminders_first', {
          time: tReminders(`units.${offset.unit}`, { count: offset.amount }),
        })
      }
      offText={t('reminders_off')}
    />
  );
}

/** How many reviews wait for a reply. Owner and managers only. */
function Waiting({ business_id }: { business_id: string }) {
  const t = useTranslations('business_home');
  const waiting = useUnansweredReviewsQuery(business_id);
  return waiting.data === undefined ? null : t('reviews_waiting', { count: waiting.data });
}

/** Number of ready discounts. Rendered only for the owner and managers, who may read them. */
function DiscountsCount({ business_id }: { business_id: string }) {
  const t = useTranslations('business_home');
  const discounts = useDiscountsQuery(business_id);
  return discounts.data && t('discounts_count', { count: discounts.data.length });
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

function DeleteBusiness({ business: { id, name } }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_home');
  const router = useRouter();
  const remove = useDeleteBusinessMutation(id);
  return (
    <DeleteButton
      label={t('delete')}
      title={t('delete_title')}
      text={t('delete_text', { name })}
      mutation={remove}
      onDeleted={() => router.replace('/businesses')}
    />
  );
}
