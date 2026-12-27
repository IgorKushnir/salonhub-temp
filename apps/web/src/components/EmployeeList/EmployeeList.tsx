'use client';

import type { OwnedBusinessDetails, StaffEmployee } from '@salonhub/shared';
import {
  Button,
  Select,
  Switch,
  buttonClasses,
  Icon,
  Avatar,
  DataTable,
  EmptyState,
} from '@salonhub/shared/components';
import { useEmployeesQuery, useMeQuery, useUpdateEmployeeMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { PageActions } from '@/components/PageSlots';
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
  const tFields = useTranslations('fields');
  const tRole = useTranslations('role');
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
        <PageActions>
          <Link
            href={{
              pathname: '/businesses/[business_id]/employees/new',
              params: { business_id: business.id },
            }}
            className={`${buttonClasses({ size: 'l' })} self-start hover:text-white`}
          >
            <Icon name="plus" />
            {t('create')}
          </Link>
        </PageActions>
      )}
      <div className="grid gap-4 sm:max-w-xl sm:grid-cols-2">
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
        <DataTable
          aria-label={t('title')}
          rows={found}
          rowKey={({ id }) => id}
          columns={[
            {
              key: 'name',
              label: tFields('first_name'),
              cell: (employee) => (
                <EmployeeName business={business} employee={employee} user_id={user_id} />
              ),
            },
            {
              key: 'position',
              label: t('position_filter'),
              cell: ({ position, role }) => [position, tRole(role)].filter(Boolean).join(' · '),
            },
            {
              key: 'phone',
              label: tFields('phone'),
              cell: ({ phone }) => (phone ? <a href={`tel:${phone}`}>{phone}</a> : '—'),
            },
            {
              key: 'email',
              label: tFields('email'),
              cell: ({ email }) => (email ? <a href={`mailto:${email}`}>{email}</a> : '—'),
            },
            {
              key: 'status',
              label: t('status_filter'),
              cell: ({ is_active }) => (
                <span className={is_active ? undefined : 'text-text-secondary'}>
                  {t(is_active ? 'active' : 'inactive')}
                </span>
              ),
            },
            {
              key: 'bookable',
              label: t('bookable'),
              cell: (employee) => (
                <BookingSwitch business={business} employee={employee} user_id={user_id} />
              ),
            },
          ]}
        />
      ) : (
        <EmptyState
          actions={
            <Button
              variant="primary-outline"
              onClick={() => {
                setPosition(ALL);
                setStatus(ALL);
              }}
            >
              {t('clear_filters')}
            </Button>
          }
        >
          {t('nothing_found')}
        </EmptyState>
      )}
    </>
  );
}

type EmployeeCellProps = Omit<ListProps, 'employees'> & { employee: StaffEmployee };

function EmployeeName({ business, employee, user_id }: EmployeeCellProps) {
  const rights = employeeRights(business, employee, user_id);
  const name = `${employee.first_name} ${employee.last_name}`;
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={name} />
      <span className="min-w-0 break-words">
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
      </span>
    </span>
  );
}

function BookingSwitch({ business, employee, user_id }: EmployeeCellProps) {
  const t = useTranslations('employees');
  const errorMessage = useEmployeeErrorMessage(business.timezone);
  const update = useUpdateEmployeeMutation(business.id, employee.id, { errorMessage });
  const rights = employeeRights(business, employee, user_id);
  const name = `${employee.first_name} ${employee.last_name}`;
  // While it is being saved the switch shows the new position; after a failure the stored one.
  const bookable = (update.isPending ? update.variables.bookable : undefined) ?? employee.bookable;

  return (
    <Switch
      checked={bookable}
      disabled={!rights.bookable || update.isPending}
      aria-label={t('booking_of', { name })}
      onChange={(on) => update.mutate({ bookable: on })}
    >
      <span className="sr-only">{t('bookable')}</span>
    </Switch>
  );
}
