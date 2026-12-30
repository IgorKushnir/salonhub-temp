import type { AppointmentSort, NewVisitClient } from '@salonhub/shared';
import type { PageParams } from '../../common/types/query.types';
import type { Appointment } from '../../database/entities';

/** The visits a person may see: of the business, or only of one employee. */
export type VisibleVisits = Pick<Appointment, 'business_id'> &
  Partial<Pick<Appointment, 'employee_id'>>;

/** The counted visits of one local day, employee and procedure. */
export interface DailyTotals {
  day: string;
  employee_id: string;
  procedure_id: string;
  visits: number;
  revenue: number;
}

/** Who books online: a signed-in user, or a guest with the code sent to their phone. */
export type Booker =
  | { user_id: string }
  | { guest: Required<Pick<NewVisitClient, 'phone'>> & NewVisitClient & { code: string } };

export interface VisitPageQuery extends PageParams {
  employee_id?: string[];
  procedure_id?: string[];
  client_id?: string;
  status?: Appointment['status'];
  scope?: 'upcoming' | 'past';
  from?: string;
  to?: string;
  sort: AppointmentSort;
}
