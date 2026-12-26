'use client';

import type { OwnedBusinessDetails, StaffEmployee } from '@salonhub/shared';
import { Button, Notice, Select, Switch } from '@salonhub/shared/components';
import { useEmployeesQuery, useMeQuery, useUpdateEmployeeMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { BusinessSection } from '@/components/BusinessSection';
import { QueryLoader } from '@/components/QueryLoader';
import { Link } from '@/i18n/navigation';
import { useEmployeeErrorMessage } from '@/lib/employee-errors';
import { employeeRights } from '@/lib/employee-rights';

export function EmployeeList({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business">
      {(business) => <Loaded business={business} />}
    </BusinessSection>
  );
}

function Loaded({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business');
  const employees = useEmployeesQuery(business.id);
  const me = useMeQuery();
  return (
    <QueryLoader queries={[employees, me]} notFound={t('not_found')}>
      {(staff, { id }) => <List business={business} employees={staff} user_id={id} />}
    </QueryLoader>
  );
}

const ALL = 'all';
const STATUSES = [ALL, 'active', 'inactive'] as const;
const keyOf = (position: string) => position.trim().toLowerCase();

interface ListProps {
  business: OwnedBusinessDetails;
  employees: StaffEmployee[];
  user_id: string;
}

function List({ business, employees, user_id }: ListProps) {
  const t = useTranslations('employees');
  const [position, setPosition] = useState(ALL);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>(ALL);
  const positions = new Map<string, string>();
  for (const employee of employees) {
    if (!employee.position) continue;
    // A prefix, because a position may be called like the choice of all.
    const key = `=${keyOf(employee.position)}`;
    if (!positions.has(key)) positions.set(key, employee.position);
  }
  const chosen = positions.has(position) ? position : ALL;
  const found = employees.filter(
    (employee) =>
      (chosen === ALL || `=${keyOf(employee.position ?? '')}` === chosen) &&
      (status === ALL || employee.is_active === (status === 'active')),
  );

  return (
    <>
      {business.my_role === 'EMPLOYEE' ? null : (
        <p className="m-0 text-center">
          <Link
            href={{
              pathname: '/businesses/[business_id]/employees/new',
              params: { business_id: business.id },
            }}
          >
            {t('create')}
          </Link>
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          aria-label={t('position_filter')}
          options={[
            { value: ALL, label: t('all_positions') },
            ...[...positions].map(([value, label]) => ({ value, label })),
          ]}
          value={chosen}
          onChange={setPosition}
        />
        <Select
          aria-label={t('status_filter')}
          options={STATUSES.map((value) => ({ value, label: t(`filter.${value}`) }))}
          value={status}
          onChange={setStatus}
        />
      </div>
      {found.length ? (
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {found.map((employee) => (
            <li key={employee.id}>
              <EmployeeCard business={business} employee={employee} user_id={user_id} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-4">
          <Notice>{t('nothing_found')}</Notice>
          <Button
            variant="primary-outline"
            onClick={() => {
              setPosition(ALL);
              setStatus(ALL);
            }}
          >
            {t('clear_filters')}
          </Button>
        </div>
      )}
    </>
  );
}

function EmployeeCard({
  business,
  employee,
  user_id,
}: Omit<ListProps, 'employees'> & { employee: StaffEmployee }) {
  const t = useTranslations('employees');
  const tRole = useTranslations('role');
  const update = useUpdateEmployeeMutation(business.id, employee.id);
  const errorMessage = useEmployeeErrorMessage(business.timezone);
  const rights = employeeRights(business, employee, user_id);
  const name = `${employee.first_name} ${employee.last_name}`;
  // While it is being saved the switch shows the new position; after a failure the stored one.
  const bookable = (update.isPending ? update.variables.bookable : undefined) ?? employee.bookable;

  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-white p-6 text-base break-words text-text-primary">
      <h2 className="m-0 text-base font-semibold">
        {rights.details || rights.hours ? (
          <Link
            href={{
              pathname: '/businesses/[business_id]/employees/[employee_id]',
              params: { business_id: business.id, employee_id: employee.id },
            }}
          >
            {name}
          </Link>
        ) : (
          name
        )}
      </h2>
      <span>{[employee.position, tRole(employee.role)].filter(Boolean).join(' · ')}</span>
      {employee.phone ? <a href={`tel:${employee.phone}`}>{employee.phone}</a> : null}
      {employee.email ? <a href={`mailto:${employee.email}`}>{employee.email}</a> : null}
      <span className={employee.is_active ? undefined : 'text-text-secondary'}>
        {t(employee.is_active ? 'active' : 'inactive')}
      </span>
      <Switch
        checked={bookable}
        disabled={!rights.bookable || update.isPending}
        aria-label={t('booking_of', { name })}
        onChange={(on) => update.mutate({ bookable: on })}
      >
        {t('bookable')}
      </Switch>
      <Notice tone="error">{errorMessage(update.error)}</Notice>
    </article>
  );
}
