'use client';

import type { AdminBusinessDetails } from '@salonhub/shared';
import { Badge, Typography } from '@salonhub/shared/components';
import { useAdminBusinessQuery } from '@salonhub/shared/queries/admin';
import { useTranslations } from 'next-intl';
import { QueryLoader } from '@/components/QueryLoader';
import { Link } from '@/i18n/navigation';
import { useInstantText } from '@/lib/instant-text';
import { fullName } from '@/lib/person-name';
import { STATUS_TONES } from '@/lib/status-tones';
import { BusinessFacts, LocationFacts, WorkingHours } from './BusinessFacts';
import { Decision } from './Decision';
import { Section } from './Section';
import { Procedures } from './Procedures';

/** Everything an admin needs to judge one business, and the decision. */
export function AdminBusiness({ business_id }: { business_id: string }) {
  const t = useTranslations('admin_business');
  const business = useAdminBusinessQuery(business_id);
  return (
    <>
      <nav className="text-sm">
        <span aria-hidden="true">← </span>
        <Link href="/admin">{t('to_list')}</Link>
      </nav>
      <QueryLoader queries={[business]} notFound={t('not_found')}>
        {(details) => <Details business={details} loading={business.isFetching} />}
      </QueryLoader>
    </>
  );
}

function Details({ business, loading }: { business: AdminBusinessDetails; loading: boolean }) {
  const t = useTranslations('admin_business');
  const tStatus = useTranslations('business.status');
  return (
    <div className="flex min-w-0 flex-col gap-8 break-words">
      <div className="flex flex-col items-center gap-2 text-center">
        <Typography variant="title-l" as="h1" className="max-w-full">
          {business.name}
        </Typography>
        <Badge tone={STATUS_TONES[business.status]}>{tStatus(business.status)}</Badge>
      </div>
      <Section title={t('info')}>
        <BusinessFacts business={business} />
      </Section>
      <Section title={t('location')}>
        <LocationFacts location={business.location} />
      </Section>
      <Section title={t('working_hours')}>
        <WorkingHours days={business.working_hours} />
      </Section>
      <Section title={t('procedures')}>
        <Procedures business={business} />
      </Section>
      <Section title={t('employees')}>
        <Employees employees={business.employees} />
      </Section>
      <Section title={t('decisions')}>
        <Decisions decisions={business.decisions} />
      </Section>
      <Decision business={business} loading={loading} />
    </div>
  );
}

function Employees({ employees }: Pick<AdminBusinessDetails, 'employees'>) {
  const t = useTranslations('admin_business');
  const tRole = useTranslations('role');
  return (
    <ul className="m-0 flex list-none flex-col gap-4 p-0">
      {employees.map((employee) => (
        <li key={employee.id} className="flex flex-col items-start gap-1">
          <strong>{fullName(employee)}</strong>
          <span className="text-sm text-text-secondary">
            {[employee.position, tRole(employee.role)].filter(Boolean).join(' · ')}
          </span>
          {employee.is_active ? null : <Badge>{t('inactive')}</Badge>}
          {employee.bookable ? null : <Badge>{t('not_bookable')}</Badge>}
        </li>
      ))}
    </ul>
  );
}

function Decisions({ decisions }: Pick<AdminBusinessDetails, 'decisions'>) {
  const t = useTranslations('admin_business');
  const instant = useInstantText();
  if (!decisions.length) return <p className="m-0">{t('no_decisions')}</p>;
  return (
    <ol className="m-0 flex list-none flex-col gap-4 p-0">
      {decisions.map(({ action, reason, created_at, admin }) => (
        <li key={created_at + action} className="flex flex-col gap-1">
          <strong>{t(`action.${action}`)}</strong>
          <span className="text-sm text-text-secondary">
            {t('decided_by', { date: instant(created_at), name: fullName(admin) })}
          </span>
          {reason ? <span className="whitespace-pre-line">{t('reason', { reason })}</span> : null}
        </li>
      ))}
    </ol>
  );
}
