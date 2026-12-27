'use client';

import {
  APPOINTMENT_STATUSES,
  type OwnedBusinessDetails,
  PERIODS,
  periodRange,
  type StaffEmployee,
  type StaffProcedure,
} from '@salonhub/shared';
import { Button, Select, TreeSelect, EmptyState, Icon } from '@salonhub/shared/components';
import {
  useAppointmentsQuery,
  useEmployeesQuery,
  useProceduresQuery,
} from '@salonhub/shared/queries';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { PageActions } from '@/components/PageSlots';
import { BusinessSection } from '@/components/BusinessSection';
import { LoadFailed } from '@/components/LoadFailed';
import { QueryLoader } from '@/components/QueryLoader';
import { MoreButton, useVisits, VisitTable } from '@/components/Visits';
import { useProcedureTree } from '@/lib/procedure-tree';
import { useNow } from '@/lib/use-now';
import {
  isFiltered,
  NO_FILTERS,
  readFilters,
  type VisitFilters,
  writeFilters,
} from '@/lib/visit-filters';
import { fullName } from '@/lib/visit-text';

export function VisitList({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business">
      {(business) => <Loaded key={business.id} business={business} />}
    </BusinessSection>
  );
}

function Loaded({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business');
  const procedures = useProceduresQuery(business.id);
  const employees = useEmployeesQuery(business.id);
  return (
    <QueryLoader queries={[procedures, employees]} notFound={t('not_found')}>
      {(all, staff) => <List business={business} procedures={all} employees={staff} />}
    </QueryLoader>
  );
}

interface ListProps {
  business: OwnedBusinessDetails;
  procedures: StaffProcedure[];
  employees: StaffEmployee[];
}

const ids = (records: { id: string }[]) => records.map(({ id }) => id);

function List({ business, procedures, employees }: ListProps) {
  const t = useTranslations('appointments');
  const visits = useVisits(business);
  const now = useNow();
  const manages = business.my_role !== 'EMPLOYEE';
  const filters = readFilters(useSearchParams(), {
    procedures: ids(procedures),
    // Employees see only their own visits.
    employees: manages ? ids(employees) : [],
  });
  // The address keeps the filters for a reload and for the way back from another page.
  const setFilters = (next: Partial<VisitFilters>) =>
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${writeFilters({ ...filters, ...next })}`,
    );
  const clear = () => setFilters({ ...NO_FILTERS, sort: filters.sort });

  const list = useAppointmentsQuery(business.id, {
    ...periodRange(filters.period, business.timezone, now),
    ...(filters.procedures.length && { procedure_id: filters.procedures }),
    ...(filters.employees.length && { employee_id: filters.employees }),
    ...(filters.status && { status: filters.status }),
    sort: filters.sort,
  });
  const items = list.data?.pages.flatMap((page) => page.items);

  return (
    <>
      <PageActions>
        <Button size="l" className="self-start" onClick={() => visits.create()}>
          <Icon name="plus" />
          {t('create')}
        </Button>
      </PageActions>
      {visits.element}
      <Filters
        business={business}
        procedures={procedures}
        employees={employees}
        filters={filters}
        onChange={setFilters}
      />
      {!items && list.isError ? <LoadFailed onRetry={() => void list.refetch()} /> : null}
      {items?.length ? (
        <VisitTable
          business={business}
          label={t('list')}
          items={items}
          visits={visits}
          sort={{ value: filters.sort, onChange: (sort) => setFilters({ sort }) }}
        />
      ) : null}
      {items && !items.length ? (
        <EmptyState
          actions={
            isFiltered(filters) ? (
              <Button variant="primary-outline" onClick={clear}>
                {t('clear_filters')}
              </Button>
            ) : (
              <Button variant="primary-outline" onClick={() => visits.create()}>
                {t('create_first')}
              </Button>
            )
          }
        >
          {t(isFiltered(filters) ? 'nothing_found' : 'empty')}
        </EmptyState>
      ) : null}
      <MoreButton list={list} />
    </>
  );
}

const ALL = 'ALL';

function Filters({
  business,
  procedures,
  employees,
  filters,
  onChange,
}: ListProps & { filters: VisitFilters; onChange: (next: Partial<VisitFilters>) => void }) {
  const t = useTranslations('appointments');
  const tProcedures = useTranslations('procedures');
  const tree = useProcedureTree();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Select
        aria-label={t('period_filter')}
        options={PERIODS.map((value) => ({ value, label: t(`period.${value}`) }))}
        value={filters.period}
        onChange={(period) => onChange({ period })}
      />
      <TreeSelect
        aria-label={t('procedure_filter')}
        nodes={tree.nodes(procedures)}
        value={filters.procedures}
        onChange={(chosen) => onChange({ procedures: chosen })}
        searchPlaceholder={tProcedures('search')}
        emptyLabel={tProcedures('nothing_found')}
        renderValue={({ length: count }) =>
          count ? t('some_procedures', { count }) : t('all_procedures')
        }
      />
      {business.my_role === 'EMPLOYEE' ? null : (
        <Select
          multiple
          searchable
          aria-label={t('employee_filter')}
          options={employees.map((employee) => ({
            value: employee.id,
            label: fullName(employee),
            description: employee.position ?? undefined,
          }))}
          value={filters.employees}
          onChange={(chosen) => onChange({ employees: chosen })}
          searchPlaceholder={t('search_employee')}
          emptyLabel={tProcedures('nothing_found')}
          renderValue={({ length: count }) =>
            count ? t('some_employees', { count }) : t('all_employees')
          }
        />
      )}
      <Select
        aria-label={t('status_filter')}
        options={[
          { value: ALL, label: t('all_statuses') },
          ...APPOINTMENT_STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
        ]}
        value={filters.status ?? ALL}
        onChange={(status) => onChange({ status: status === ALL ? null : status })}
      />
    </div>
  );
}
