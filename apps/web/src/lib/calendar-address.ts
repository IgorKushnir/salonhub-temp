import { CalendarDateSchema, type StaffEmployee } from '@salonhub/shared';

export const CALENDAR_VIEWS = ['day', 'week'] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

export interface CalendarAddress {
  view: CalendarView;
  /** In the week view any date of the week. */
  date: string;
  /** `null` while nobody was chosen. */
  employee_id: string | null;
}

export interface CalendarScope {
  /** In the time zone of the business. */
  today: string;
  /** Who can be chosen. Empty when there is no choice. */
  employees: Pick<StaffEmployee, 'id'>[];
}

/** View, date and employee of the address of the page. Values that mean nothing become defaults. */
export function readCalendar(
  params: Pick<URLSearchParams, 'get'>,
  { today, employees }: CalendarScope,
): CalendarAddress {
  const employee_id = params.get('employee_id');
  return {
    view: CALENDAR_VIEWS.find((view) => view === params.get('view')) ?? 'day',
    date: CalendarDateSchema.safeParse(params.get('date')).data ?? today,
    employee_id: employees.find(({ id }) => id === employee_id)?.id ?? null,
  };
}

/** `?view=week&date=2026-12-31&employee_id=…`, without the defaults. */
export function writeCalendar(
  { view, date, employee_id }: CalendarAddress,
  { today, employees }: CalendarScope,
): string {
  const params = new URLSearchParams([
    ...(view === 'day' ? [] : [['view', view]]),
    ...(date === today ? [] : [['date', date]]),
    ...(employees.some(({ id }) => id === employee_id) ? [['employee_id', employee_id!]] : []),
  ]);
  return params.size ? `?${params.toString()}` : '';
}

type Performer = Pick<StaffEmployee, 'is_active' | 'procedure_ids'>;

export const isPerforming = ({ is_active, procedure_ids }: Performer) =>
  is_active && procedure_ids.length > 0;

/** Whose week is shown when nobody was chosen. */
export const defaultEmployee = <T extends Performer>(employees: T[]): T | undefined =>
  employees.find(isPerforming) ?? employees[0];
