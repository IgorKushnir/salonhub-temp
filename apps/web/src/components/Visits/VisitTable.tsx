'use client';

import {
  APPOINTMENT_SORTS,
  type AppointmentSort,
  type OwnedBusinessDetails,
  type StaffAppointment,
} from '@salonhub/shared';
import { Avatar, DataTable, type DataTableColumn, DropdownMenu } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { fullName, useVisitText } from '@/lib/visit-text';
import type { Visits } from './useVisits';
import { VisitStatus } from './VisitStatus';

export interface VisitTableProps {
  business: OwnedBusinessDetails;
  label: string;
  /** The visits to show, and what the user can do with them. */
  items: StaffAppointment[];
  visits: Pick<Visits, 'open' | 'actions'>;
  sort?: { value: AppointmentSort; onChange: (sort: AppointmentSort) => void };
  /** On the page of a client all visits are theirs. */
  withoutClient?: boolean;
}

export function VisitTable({
  business,
  label,
  items,
  visits,
  sort,
  withoutClient = false,
}: VisitTableProps) {
  const t = useTranslations('appointments');
  const text = useVisitText(business);
  const opener = (visit: StaffAppointment, content: ReactNode) => (
    <button
      type="button"
      onClick={() => visits.open(visit)}
      className="min-w-0 cursor-pointer rounded-sm text-left font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {content}
    </button>
  );
  const client: DataTableColumn<StaffAppointment> = {
    key: 'client',
    label: t('client'),
    sortKey: 'client',
    cell: (visit) => {
      const name = text.client(visit.client);
      return (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={name} />
          {opener(visit, name)}
        </span>
      );
    },
  };
  const date: DataTableColumn<StaffAppointment> = {
    key: 'date',
    label: t('date'),
    sortKey: 'date',
    firstDirection: 'desc',
    cell: (visit) => (withoutClient ? opener(visit, text.range(visit)) : text.range(visit)),
  };
  const rest: DataTableColumn<StaffAppointment>[] = [
    { key: 'procedure', label: t('procedure'), cell: ({ procedure }) => procedure.name },
    { key: 'employee', label: t('employee'), cell: ({ employee }) => fullName(employee) },
    { key: 'price', label: t('price'), sortKey: 'price', cell: text.price },
    {
      key: 'status',
      label: t('status_column'),
      cell: ({ status }) => <VisitStatus status={status} />,
    },
  ];

  return (
    <DataTable
      aria-label={label}
      columns={
        withoutClient ? [date, ...rest] : [client, ...rest.slice(0, 2), date, ...rest.slice(2)]
      }
      rows={items}
      rowKey={({ id }) => id}
      onRowClick={visits.open}
      actionsLabel={t('actions')}
      actions={(visit) => (
        <DropdownMenu
          trigger={<span aria-hidden="true">•••</span>}
          triggerLabel={t('actions_of', {
            client: text.client(visit.client),
            date: text.range(visit),
          })}
          items={visits.actions(visit)}
        />
      )}
      sort={
        sort && {
          ...sort,
          label: t('sort_by'),
          options: APPOINTMENT_SORTS.map((value) => ({ value, label: t(`sort.${value}`) })),
        }
      }
    />
  );
}
