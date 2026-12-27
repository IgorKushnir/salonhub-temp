import {
  CalendarDateSchema,
  STATISTICS_VIEWS,
  type StatisticsView,
  type StaffEmployee,
} from '@salonhub/shared';

export const STATISTICS_CHARTS = ['revenue', 'visits'] as const;
export type StatisticsChart = (typeof STATISTICS_CHARTS)[number];

export interface StatisticsAddress {
  view: StatisticsView;
  /** Any date of the period. */
  date: string;
  /** `null` for all employees. */
  employee_id: string | null;
  chart: StatisticsChart;
}

export interface StatisticsScope {
  /** In the time zone of the business. */
  today: string;
  /** Who can be chosen. Empty when there is no choice. */
  employees: Pick<StaffEmployee, 'id'>[];
}

/** What the address of the page says. Values that mean nothing become defaults. */
export function readStatistics(
  params: Pick<URLSearchParams, 'get'>,
  { today, employees }: StatisticsScope,
): StatisticsAddress {
  const employee_id = params.get('employee_id');
  return {
    view: STATISTICS_VIEWS.find((view) => view === params.get('view')) ?? 'month',
    date: CalendarDateSchema.safeParse(params.get('date')).data ?? today,
    employee_id: employees.find(({ id }) => id === employee_id)?.id ?? null,
    chart: STATISTICS_CHARTS.find((chart) => chart === params.get('chart')) ?? 'revenue',
  };
}

/** `?view=week&date=2026-12-31&employee_id=…&chart=visits`, without the defaults. */
export function writeStatistics(
  { view, date, employee_id, chart }: StatisticsAddress,
  { today, employees }: StatisticsScope,
): string {
  const params = new URLSearchParams([
    ...(view === 'month' ? [] : [['view', view]]),
    ...(date === today ? [] : [['date', date]]),
    ...(employees.some(({ id }) => id === employee_id) ? [['employee_id', employee_id!]] : []),
    ...(chart === 'revenue' ? [] : [['chart', chart]]),
  ]);
  return params.size ? `?${params.toString()}` : '';
}
