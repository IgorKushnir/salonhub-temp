import { type BookingEmployee, DateTimeSchema } from '@salonhub/shared';

export interface BookingAddress {
  /** `null` while nobody was chosen. */
  employee_id: string | null;
  /** The chosen time. It may be taken in the meantime. */
  starts_at: string | null;
  /** Whether the client has continued to the contacts. */
  is_contacts: boolean;
}

/**
 * The choice in the address of the booking page. Values that mean nothing are ignored, and a time
 * means nothing without an employee. Never put contacts or codes here.
 */
export function readBooking(
  params: Pick<URLSearchParams, 'get'>,
  employees: Pick<BookingEmployee, 'id'>[],
): BookingAddress {
  const found = employees.find(({ id }) => id === params.get('employee'));
  const employee_id = (employees.length === 1 ? employees[0]! : found)?.id ?? null;
  // The time of somebody who cannot be booked any more says nothing about the others.
  const is_known = found ?? !params.get('employee');
  const time = DateTimeSchema.safeParse(params.get('starts_at')).data;
  const starts_at = employee_id && is_known && time ? new Date(time).toISOString() : null;
  return {
    employee_id,
    starts_at,
    is_contacts: starts_at !== null && params.get('step') === 'contacts',
  };
}

/** `?employee=…&starts_at=…&step=contacts`, or nothing. */
export function writeBooking({ employee_id, starts_at, is_contacts }: BookingAddress): string {
  const params = new URLSearchParams([
    ...(employee_id ? [['employee', employee_id]] : []),
    ...(starts_at ? [['starts_at', starts_at]] : []),
    ...(starts_at && is_contacts ? [['step', 'contacts']] : []),
  ]);
  return params.size ? `?${params.toString()}` : '';
}
