import { addDays, type FreeDay, instantToLocal, localTimeToInstant } from '@salonhub/shared';
import { expect } from 'vitest';
import { Business, BusinessLocation, BusinessWorkingHour } from '../database/entities';
import { factories } from './factories';
import type { Api } from './http';
import { KYIV } from './market';
import type { people } from './people';
import { salons } from './salon';

const TIMEZONE = 'Europe/Kyiv';
/** The local date some days from now. */
export const day = (days: number) => addDays(instantToLocal(new Date(), TIMEZONE).date, days);
/** The instant of a local time some days from now. */
export const at = (days: number, time: string) =>
  localTimeToInstant(day(days), time, TIMEZONE).toISOString();

type Poster = Pick<Awaited<ReturnType<ReturnType<typeof people>['person']>>, 'post'>;

/** A public salon, open every day from 09:00 to 18:00, where two employees can be booked. */
export function onlineSalons(getApi: () => Api) {
  const salon = salons(getApi);
  const make = factories(() => getApi().db);

  return async function onlineSalon() {
    const { manager } = getApi().db;
    const parts = await salon();
    const { business, procedure, employee } = parts;
    await manager.update(Business, business.id, {
      status: 'PUBLISHED',
      submitted_at: new Date(),
      published_at: new Date(),
      booking_min_lead_minutes: 0,
    });
    await manager.insert(BusinessLocation, {
      business_id: business.id,
      city_id: (await make.city()).id,
      address: 'Khreshchatyk 1',
      geo: KYIV,
    });
    await manager.insert(
      BusinessWorkingHour,
      [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
        business_id: business.id,
        weekday,
        opens_at: '09:00',
        closes_at: '18:00',
        is_closed: false,
      })),
    );
    const path = `/businesses/by-slug/${business.slug}/procedures/${procedure.id}`;
    const visit = (starts_at: string, values: object = {}) => ({
      business_id: business.id,
      employee_id: employee.id,
      procedure_id: procedure.id,
      starts_at,
      ...values,
    });
    const free = async (from = 1, to = from, employee_id = employee.id) => {
      const response = await getApi().send(
        'get',
        `${path}/free-times?employee_id=${employee_id}&from=${day(from)}&to=${day(to)}`,
      );
      expect(response.status).toBe(200);
      return response.body as FreeDay[];
    };
    return {
      ...parts,
      manage: parts.url,
      path,
      input: visit,
      free,
      /** Local times that are free on one date. */
      times: async (days = 1) =>
        (await free(days)).flatMap(({ starts_at }) =>
          starts_at.map((instant) => instantToLocal(instant, TIMEZONE).time),
        ),
      book: (person: Poster, starts_at: string, values: object = {}) =>
        person.post('/bookings', visit(starts_at, values)),
    };
  };
}
