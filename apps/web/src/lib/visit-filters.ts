import {
  APPOINTMENT_SORTS,
  APPOINTMENT_STATUSES,
  type AppointmentSort,
  type AppointmentStatus,
  type Period,
  PERIODS,
} from '@salonhub/shared';

export interface VisitFilters {
  period: Period;
  procedures: string[];
  employees: string[];
  status: AppointmentStatus | null;
  sort: AppointmentSort;
}

export const NO_FILTERS: VisitFilters = {
  period: 'all',
  procedures: [],
  employees: [],
  status: null,
  sort: 'date-desc',
};

const oneOf = <T extends string>(values: readonly T[], value: string | null) =>
  values.find((known) => known === value);

/** Filters of the address of the page. Values that mean nothing (any more) are left out. */
export function readFilters(
  params: Pick<URLSearchParams, 'get' | 'getAll'>,
  known: { procedures: string[]; employees: string[] },
): VisitFilters {
  return {
    period: oneOf(PERIODS, params.get('period')) ?? NO_FILTERS.period,
    procedures: known.procedures.filter((id) => params.getAll('procedure').includes(id)),
    employees: known.employees.filter((id) => params.getAll('employee').includes(id)),
    status: oneOf(APPOINTMENT_STATUSES, params.get('status')) ?? null,
    sort: oneOf(APPOINTMENT_SORTS, params.get('sort')) ?? NO_FILTERS.sort,
  };
}

/** `?period=week&status=SCHEDULED`, without what is not filtered. */
export function writeFilters({ period, procedures, employees, status, sort }: VisitFilters) {
  const params = new URLSearchParams([
    ...(period === NO_FILTERS.period ? [] : [['period', period]]),
    ...procedures.map((id) => ['procedure', id]),
    ...employees.map((id) => ['employee', id]),
    ...(status ? [['status', status]] : []),
    ...(sort === NO_FILTERS.sort ? [] : [['sort', sort]]),
  ]);
  return params.size ? `?${params.toString()}` : '';
}

export const isFiltered = ({ period, procedures, employees, status }: VisitFilters) =>
  period !== 'all' || procedures.length > 0 || employees.length > 0 || status !== null;
