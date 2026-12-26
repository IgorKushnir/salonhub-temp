import type {
  ClientDetails,
  ClientListItem,
  OwnedBusinessDetails,
  StaffAppointment,
  StaffProcedure,
} from '@salonhub/shared';
import type { Mock } from 'vitest';
import { answer, business } from './business';
import { user } from './render';
import { anna, french, olha, staffAnswers } from './staff';

/** Thursday 8 January 2026, 00:30 in Kyiv. In New York it is still Wednesday. */
export const NOW = new Date('2026-01-07T22:30:00.000Z');

const id = (n: number) => `2b3c4d5e-6f7a-4b8c-9d0e-${String(n).padStart(12, '0')}`;

export const manicure: StaffProcedure = {
  ...french,
  id: id(1),
  name: 'Manicure',
  price_type: 'FIXED',
  price: 50000,
  duration_min: 60,
  buffer_after_min: 0,
  employee_ids: [anna.id, olha.id],
};
export const pedicure: StaffProcedure = {
  ...manicure,
  id: id(2),
  name: 'Pedicure',
  price: 80000,
  duration_min: 90,
  employee_ids: [olha.id],
};

/** Friday 9 January, 10:00 to 11:00 in Kyiv. */
export const visit: StaffAppointment = {
  id: id(10),
  business_id: business.id,
  employee_id: olha.id,
  client_id: id(20),
  procedure_id: manicure.id,
  starts_at: '2026-01-09T08:00:00.000Z',
  ends_at: '2026-01-09T09:00:00.000Z',
  buffer_end_at: '2026-01-09T09:10:00.000Z',
  price: 45000,
  currency: 'UAH',
  duration_min: 60,
  buffer_after_min: 10,
  status: 'SCHEDULED',
  source: 'MANUAL',
  comment: 'Likes tea',
  created_by: user.id,
  created_at: '2026-01-05T08:00:00.000Z',
  client: {
    id: id(20),
    first_name: 'Olena',
    last_name: 'Marchuk',
    phone: '+380671112233',
    is_deleted: false,
  },
  employee: { id: olha.id, first_name: 'Olha', last_name: 'Bila' },
  procedure: { id: manicure.id, name: 'Manicure' },
  creator: { first_name: 'Anna', last_name: 'Koval', is_deleted: false },
};
/** Wednesday 7 January, 10:00 in Kyiv: it has started, but nobody has set its result. */
export const started: StaffAppointment = {
  ...visit,
  id: id(11),
  starts_at: '2026-01-07T08:00:00.000Z',
  ends_at: '2026-01-07T09:00:00.000Z',
  buffer_end_at: '2026-01-07T09:10:00.000Z',
};
export const finished: StaffAppointment = { ...started, id: id(12), status: 'COMPLETED' };

export const client: ClientDetails = {
  id: id(20),
  business_id: business.id,
  user_id: null,
  first_name: 'Olena',
  last_name: 'Marchuk',
  phone: '+380671112233',
  email: 'olena@example.com',
  notes: 'Allergic to acetone',
  created_at: '2026-01-01T00:00:00.000Z',
  visits: { upcoming: 1, completed: 2, cancelled: 3, no_show: 4, total: 11 },
};
export const listed: ClientListItem = {
  id: client.id,
  business_id: client.business_id,
  user_id: null,
  first_name: client.first_name,
  last_name: client.last_name,
  phone: client.phone,
  email: client.email,
  created_at: client.created_at,
  last_visit: { starts_at: visit.starts_at, ends_at: visit.ends_at },
};

export const pageOf = <T>(...items: T[]) => ({
  items,
  total: items.length,
  page: 1,
  page_size: 20,
});

/** Answers of a business with these visits. The browser and the business have the same clock. */
export function visitAnswers({
  current = business,
  visits = [visit],
  clients = [listed],
  procedures = [manicure, pedicure],
}: {
  current?: OwnedBusinessDetails;
  visits?: StaffAppointment[];
  clients?: ClientListItem[];
  procedures?: StaffProcedure[];
} = {}): Record<string, unknown> {
  const url = `/businesses/${current.id}`;
  return {
    ...staffAnswers({ current, procedures }),
    [`${url}/appointments`]: pageOf(...visits),
    ...Object.fromEntries(visits.map((one) => [`${url}/appointments/${one.id}`, one])),
    [`${url}/employees/${anna.id}/busy-times`]: [],
    [`${url}/employees/${olha.id}/busy-times`]: visits
      .filter(({ status }) => status !== 'CANCELLED')
      .map(({ id: appointment_id, starts_at, buffer_end_at }) => ({
        appointment_id,
        starts_at,
        buffer_end_at,
      })),
    [`${url}/clients`]: pageOf(...clients),
    [`${url}/clients/${client.id}`]: client,
  };
}

/** Parameters of all requests for one address. */
export const paramsOf = (get: Mock, path: string) =>
  get.mock.calls
    .filter(([url]) => url === `/businesses/${business.id}/${path}`)
    .map(([, config]) => (config as { params: Record<string, unknown> }).params);

export { answer };
