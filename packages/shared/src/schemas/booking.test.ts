import { describe, expect, it } from 'vitest';
import { ID } from '../test/helpers';
import { CreateOnlineAppointmentSchema } from './appointment';
import {
  CreateGuestAppointmentSchema,
  FreeTimesQuerySchema,
  GuestContactFormSchema,
  RequestBookingCodeSchema,
} from './booking';

const online = {
  business_id: ID,
  employee_id: ID,
  procedure_id: ID,
  starts_at: '2026-01-06T08:00:00Z',
};
const guest = { ...online, first_name: 'Iryna', phone: '+380501234567', code: '012345' };

describe('online booking', () => {
  it.each(['price', 'comment', 'client_id'])('has no %s', (field) => {
    expect(CreateOnlineAppointmentSchema.safeParse(online).success).toBe(true);
    for (const [schema, body] of [
      [CreateOnlineAppointmentSchema, online],
      [CreateGuestAppointmentSchema, guest],
    ] as const) {
      expect(schema.safeParse({ ...body, [field]: ID }).success).toBe(false);
    }
  });

  it.each([
    ['first_name', ''],
    ['first_name', 'x'.repeat(81)],
    ['last_name', 'x'.repeat(81)],
    ['phone', '+48501234567'],
    ['phone', '+38050123456'],
    ['code', '12345'],
    ['code', '12345a'],
  ])('of a guest names a wrong %s: %s', (field, value) => {
    const { error } = CreateGuestAppointmentSchema.safeParse({ ...guest, [field]: value });
    expect(error?.issues.map(({ path }) => path[0])).toEqual([field]);
  });
});

describe('FreeTimesQuerySchema', () => {
  const valid = (from: string, to: string) =>
    FreeTimesQuerySchema.safeParse({ employee_id: ID, from, to }).success;
  it('takes 1 to 42 dates', () => {
    expect(valid('2026-01-01', '2026-01-01')).toBe(true);
    expect(valid('2026-01-01', '2026-02-11')).toBe(true);
    expect(valid('2026-01-01', '2026-02-12')).toBe(false);
    expect(valid('2026-01-02', '2026-01-01')).toBe(false);
    expect(valid('2026-02-30', '2026-03-01')).toBe(false);
  });
});

describe('guest forms', () => {
  it('ask for a code with a phone and a known language only', () => {
    const { phone } = guest;
    expect(RequestBookingCodeSchema.safeParse({ phone, locale: 'ua' }).success).toBe(true);
    expect(RequestBookingCodeSchema.safeParse({ phone, locale: 'de' }).success).toBe(false);
  });

  it('allow an empty last name', () => {
    const form = { first_name: 'Iryna', last_name: '', phone: guest.phone };
    expect(GuestContactFormSchema.parse(form).last_name).toBeNull();
  });
});
