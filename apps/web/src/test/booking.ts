import {
  addDays,
  type BookingEmployee,
  type BookingOptions,
  type ClientAppointment,
  type FreeDay,
  localTimeToInstant,
} from '@salonhub/shared';
import type { Mock } from 'vitest';
import { kyiv, minimalBusiness, service, uuid } from './market';

/** Data of the booking page. In Kyiv it is Monday 5 January, 10:00. */
export const NOW = new Date('2026-01-05T08:00:00Z');
export const TODAY = '2026-01-05';

export const olha: BookingEmployee = {
  id: uuid(700),
  first_name: 'Olha',
  last_name: 'Bondar',
  position: 'Stylist',
  avatar: null,
  price: 80000,
  price_type: 'FIXED',
  duration_min: 60,
};
export const iryna: BookingEmployee = {
  ...olha,
  id: uuid(701),
  first_name: 'Iryna',
  last_name: 'Melnyk',
  price: 100000,
  duration_min: 90,
};
export const maria: BookingEmployee = { ...olha, id: uuid(702), first_name: 'Maria' };

export const options: BookingOptions = {
  business: {
    id: minimalBusiness.id,
    slug: 'anna',
    name: 'Nails by Anna',
    phones: [{ number: '+380441234567', label: 'Reception' }],
    timezone: 'Europe/Kyiv',
    currency: 'UAH',
    location: { address: 'Main 1', city: kyiv, district: null },
    logo: null,
  },
  procedure: { id: service(1).id, name: 'Manicure' },
  employees: [olha],
  booking_max_horizon_days: 40,
  guest_booking: true,
};
export const bookingUrl = `/businesses/by-slug/anna/procedures/${options.procedure.id}`;

/** An instant of a local time in Kyiv. */
export const at = (date: string, time: string) =>
  localTimeToInstant(date, time, 'Europe/Kyiv').toISOString();
export const freeDay = (date: string, ...times: string[]): FreeDay => ({
  date,
  starts_at: times.map((time) => at(date, time)),
});

/** Answers with the free days of an employee inside the period, as the real API does. */
export function answerFreeTimes(get: Mock, free: Record<string, FreeDay[]>, others = {}) {
  get.mockImplementation(
    (url: string, config?: { params: { employee_id: string; from: string; to: string } }) => {
      if (url !== `${bookingUrl}/free-times`) {
        return Promise.resolve((others as Record<string, unknown>)[url]);
      }
      const { employee_id, from, to } = config!.params;
      const days = free[employee_id] ?? [];
      return Promise.resolve(days.filter(({ date }) => from <= date && date <= to));
    },
  );
}

export const bookedVisit = (
  starts_at: string,
  changes: Partial<ClientAppointment> = {},
): ClientAppointment => ({
  id: uuid(800),
  business_id: options.business.id,
  employee_id: olha.id,
  procedure_id: options.procedure.id,
  starts_at,
  ends_at: new Date(Date.parse(starts_at) + 3_600_000).toISOString(),
  duration_min: 60,
  price: 80000,
  currency: 'UAH',
  status: 'SCHEDULED',
  source: 'ONLINE',
  created_at: NOW.toISOString(),
  ...changes,
});
export const TOMORROW = addDays(TODAY, 1);
