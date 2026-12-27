import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Appointment,
  Business,
  BusinessSlugRedirect,
  BusinessWorkingHour,
  Client,
  Employee,
  EmployeeProcedure,
  EmployeeShiftTemplate,
  Media,
  Notification,
  Procedure,
  ReminderSettings,
  TimeOff,
} from '../database/entities';
import { at, day, onlineSalons } from '../test/booking';
import { uniquePhone, uniqueSlug } from '../test/database';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const salon = onlineSalons(() => api);
const { person } = people(() => api);
const get = (url: string) => api.send('get', url);
const CREATED = [201, undefined];
const NOT_FREE = [409, 'TIME_NOT_AVAILABLE'];

describe('booking options', () => {
  it('are public and contain only what clients may see', async () => {
    const { path, business, employee, colleague, procedure } = await salon();
    await api.db.manager.update(
      EmployeeProcedure,
      { employee_id: employee.id, procedure_id: procedure.id },
      { price: 120000, duration_min: 90 },
    );
    await api.db.manager.update(Employee, employee.id, { first_name: 'Alla' });
    await api.db.manager.insert(Media, {
      owner_type: 'EMPLOYEE',
      owner_id: employee.id,
      kind: 'AVATAR',
      storage_key: uniqueSlug('key'),
    });
    const { status, body } = await get(`${path}/booking`);
    expect(status).toBe(200);
    expect(Object.keys(body).sort()).toEqual([
      'booking_max_horizon_days',
      'business',
      'employees',
      'guest_booking',
      'procedure',
    ]);
    expect(Object.keys(body.business).sort()).toEqual([
      'currency',
      'id',
      'location',
      'logo',
      'name',
      'phones',
      'slug',
      'timezone',
    ]);
    expect(Object.keys(body.business.location).sort()).toEqual(['address', 'city', 'district']);
    expect(Object.keys(body.employees[0]).sort()).toEqual([
      'avatar',
      'duration_min',
      'first_name',
      'id',
      'last_name',
      'position',
      'price',
      'price_type',
    ]);
    expect(body).toMatchObject({
      business: { id: business.id, slug: business.slug, logo: null },
      procedure: { id: procedure.id, name: 'Manicure' },
      booking_max_horizon_days: 60,
      guest_booking: false,
    });
    expect(Object.keys(body.procedure).sort()).toEqual(['id', 'name']);
    expect(body.employees).toMatchObject([
      { id: employee.id, price: 120000, price_type: 'FIXED', duration_min: 90, avatar: {} },
      { id: colleague.employee_id, price: 80000, duration_min: 60, avatar: null },
    ]);
  });

  it('call a procedure free only for those who ask no price', async () => {
    const { path, employee, procedure } = await salon();
    const { manager } = api.db;
    await manager.update(Procedure, procedure.id, { price_type: 'FREE', price: null });
    await manager.update(EmployeeProcedure, { employee_id: employee.id }, { price: 5000 });
    const { body } = await get(`${path}/booking`);
    const types = body.employees.map((one: { price: number; price_type: string }) => [
      one.price,
      one.price_type,
    ]);
    expect(types.sort()).toEqual([
      [null, 'FREE'],
      [5000, 'FIXED'],
    ]);
  });

  it('are found by an earlier address and name the current one', async () => {
    const { business, procedure } = await salon();
    const slug = uniqueSlug('old');
    await api.db.manager.insert(BusinessSlugRedirect, { slug, business_id: business.id });
    const { body } = await get(`/businesses/by-slug/${slug}/procedures/${procedure.id}/booking`);
    expect(body.business.slug).toBe(business.slug);
  });

  it('do not exist for what cannot be booked, and neither do its free times', async () => {
    const { manager } = api.db;
    const cases: ((parts: Awaited<ReturnType<typeof salon>>) => Promise<unknown>)[] = [
      ({ business }) => manager.update(Business, business.id, { status: 'HIDDEN' }),
      ({ procedure }) => manager.update(Procedure, procedure.id, { status: 'INACTIVE' }),
      ({ procedure }) => manager.update(Procedure, procedure.id, { online_booking: false }),
      ({ business }) => manager.update(Employee, { business_id: business.id }, { bookable: false }),
      ({ business }) =>
        manager.update(
          Employee,
          { business_id: business.id, role: 'EMPLOYEE' },
          { is_active: false },
        ),
    ];
    for (const change of cases) {
      const parts = await salon();
      const free = `${parts.path}/free-times?employee_id=${parts.employee.id}&from=${day(1)}&to=${day(1)}`;
      expect((await get(free)).status).toBe(200);
      await change(parts);
      expect(answer(await get(`${parts.path}/booking`))).toEqual([404, 'NOT_FOUND']);
      expect(answer(await get(free))).toEqual([404, 'NOT_FOUND']);
    }
    const [one, other] = [await salon(), await salon()];
    const foreign = `/businesses/by-slug/${one.business.slug}/procedures/${other.procedure.id}`;
    expect((await get(`${foreign}/booking`)).status).toBe(404);
  });

  it('are announced on the page of the business', async () => {
    const { business, procedure } = await salon();
    const { manager } = api.db;
    const isBookable = async () => {
      const { body } = await get(`/businesses/by-slug/${business.slug}`);
      return body.procedures[0]?.is_bookable;
    };
    expect(await isBookable()).toBe(true);
    await manager.update(Procedure, procedure.id, { online_booking: false });
    expect(await isBookable()).toBe(false);
    await manager.update(Procedure, procedure.id, { online_booking: true });
    await manager.update(Employee, { business_id: business.id }, { bookable: false });
    expect(await isBookable()).toBe(false);
    await manager.update(Procedure, procedure.id, { status: 'INACTIVE' });
    // It is not listed at all.
    expect(await isBookable()).toBeUndefined();
  });
});

describe('free times', () => {
  it('leave room around visits, for the visit and its pause', async () => {
    const { times, visit, procedure, employee } = await salon();
    const { manager } = api.db;
    await manager.update(Procedure, procedure.id, { buffer_after_min: 0 });
    for (const weekday of [1, 2, 3, 4, 5, 6, 7]) {
      await manager.insert(EmployeeShiftTemplate, {
        employee_id: employee.id,
        weekday,
        start: '09:00',
        end: '13:00',
      });
    }
    // 10:00 to 11:00 and a pause of 10 minutes.
    const { id } = await visit(at(1, '10:00'));
    expect(await times()).toEqual(['09:00', '11:10', '11:25', '11:40', '11:55']);
    await manager.update(Procedure, procedure.id, { buffer_after_min: 5 });
    expect(await times()).toEqual(['11:10', '11:25', '11:40', '11:55']);
    await manager.update(Appointment, id, { status: 'CANCELLED' });
    expect(await times()).toContain('10:00');
  });

  it('follow the weekly hours inside the business hours', async () => {
    const { free, employee, business } = await salon();
    const { manager } = api.db;
    const weekday = new Date(`${day(1)}T00:00:00Z`).getUTCDay() || 7;
    await manager.insert(EmployeeShiftTemplate, {
      employee_id: employee.id,
      weekday,
      start: '08:00',
      end: '10:00',
    });
    const days = await free(1, 7);
    // The other weekdays are days off now.
    expect(days).toEqual([{ date: day(1), starts_at: [at(1, '09:00')] }]);
    await manager.delete(BusinessWorkingHour, { business_id: business.id });
    expect(await free(1, 7)).toEqual([]);
  });

  it('do not tell a full day from time off, and never contain more than starts', async () => {
    const { free, visit, employee } = await salon();
    for (const time of ['09:00', '10:10', '11:20', '12:30', '13:40', '14:50', '16:00', '17:10']) {
      await visit(at(1, time));
    }
    await api.db.manager.insert(TimeOff, {
      employee_id: employee.id,
      type: 'SICK',
      note: 'flu',
      starts_at: at(2, '00:00'),
      ends_at: at(3, '12:00'),
    });
    const days = await free(1, 3);
    expect(days.map(({ date }) => date)).toEqual([day(3)]);
    expect(days[0]!.starts_at[0]).toBe(at(3, '12:00'));
    expect(Object.keys(days[0]!)).toEqual(['date', 'starts_at']);
  });

  it('use the own duration of the employee', async () => {
    const { times, employee } = await salon();
    await api.db.manager.update(
      EmployeeProcedure,
      { employee_id: employee.id },
      { duration_min: 480 },
    );
    expect(await times()).toEqual(['09:00', '09:15', '09:30', '09:45', '10:00']);
  });

  it('keep the lead time and the horizon', async () => {
    const { free, business } = await salon();
    await api.db.manager.update(Business, business.id, {
      booking_min_lead_minutes: 26 * 60,
      booking_max_horizon_days: 5,
    });
    const starts = (await free(0, 10)).flatMap(({ starts_at }) => starts_at).map(Date.parse);
    const hours = (value: number) => Date.now() + value * 3_600_000;
    expect(starts.length).toBeGreaterThan(0);
    expect(Math.min(...starts)).toBeGreaterThanOrEqual(hours(25.9));
    expect(Math.max(...starts)).toBeLessThanOrEqual(hours(5 * 24));
  });

  it('are asked for 1 to 42 dates of an employee who performs the procedure', async () => {
    const { path, employee, business } = await salon();
    const ask = (from: string, to: string, employee_id = employee.id) =>
      get(`${path}/free-times?employee_id=${employee_id}&from=${from}&to=${to}`);
    expect((await ask(day(0), day(41))).status).toBe(200);
    expect(answer(await ask(day(0), day(42)))).toEqual([400, 'VALIDATION_FAILED']);
    expect(answer(await ask(day(1), day(0)))).toEqual([400, 'VALIDATION_FAILED']);
    expect((await ask(day(1), day(1), business.id)).status).toBe(404);
  });
});

describe('booking with an account', () => {
  it('creates a visit of the person with the price and the end of the system', async () => {
    const { book, manage, user, employee } = await salon();
    const client = await person();
    const response = await book(client, at(1, '10:00'));
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      status: 'SCHEDULED',
      source: 'ONLINE',
      price: 80000,
      currency: 'UAH',
      starts_at: at(1, '10:00'),
      ends_at: at(1, '11:00'),
      employee_id: employee.id,
    });
    for (const field of ['client_id', 'created_by', 'comment']) {
      expect(response.body).not.toHaveProperty(field);
    }
    const { body } = await user.get(`${manage}/appointments/${response.body.id}`);
    expect(body).toMatchObject({
      created_by: client.id,
      creator: { first_name: 'Anna' },
      client: { first_name: 'Anna' },
    });
  });

  it('needs a valid token', async () => {
    const { input, business } = await salon();
    const body = input(at(1, '10:00'));
    for (const token of [undefined, 'wrong']) {
      const response = await api.send('post', '/bookings', { body, token });
      expect(answer(response)).toEqual([401, 'UNAUTHORIZED']);
    }
    expect(await api.db.manager.countBy(Appointment, { business_id: business.id })).toBe(0);
  });

  it.each(['price', 'comment', 'client_id'])('does not accept %s', async (field) => {
    const { book } = await salon();
    const response = await book(await person(), at(1, '10:00'), { [field]: 'x' });
    expect(answer(response)).toEqual([400, 'VALIDATION_FAILED']);
  });

  it('refuses what is not offered online', async () => {
    const { manager } = api.db;
    const client = await person();
    type Parts = Awaited<ReturnType<typeof salon>>;
    const cases: [(parts: Parts) => Promise<unknown>, unknown[]][] = [
      [
        ({ business }) => manager.update(Business, business.id, { status: 'HIDDEN' }),
        [404, 'NOT_FOUND'],
      ],
      [
        ({ procedure }) => manager.update(Procedure, procedure.id, { online_booking: false }),
        [422, 'PROCEDURE_NOT_AVAILABLE'],
      ],
      [
        ({ procedure }) => manager.update(Procedure, procedure.id, { status: 'INACTIVE' }),
        [422, 'PROCEDURE_NOT_AVAILABLE'],
      ],
      [
        ({ employee }) => manager.update(Employee, employee.id, { bookable: false }),
        [422, 'EMPLOYEE_NOT_AVAILABLE'],
      ],
      [
        ({ employee }) =>
          manager.update(Employee, employee.id, { is_active: false, deleted_at: new Date() }),
        [422, 'EMPLOYEE_NOT_AVAILABLE'],
      ],
      [
        ({ employee }) => manager.delete(EmployeeProcedure, { employee_id: employee.id }),
        [422, 'PROCEDURE_NOT_PERFORMED'],
      ],
    ];
    for (const [change, expected] of cases) {
      const parts = await salon();
      await change(parts);
      expect(answer(await parts.book(client, at(1, '10:00')))).toEqual(expected);
      const where = { business_id: parts.business.id };
      expect(await manager.countBy(Appointment, where)).toBe(0);
      // Not even a client.
      expect(await manager.countBy(Client, where)).toBe(1);
    }
  });

  it('refuses times that are not offered', async () => {
    const { book, employee, business, visit } = await salon();
    const client = await person();
    await api.db.manager.update(Business, business.id, { booking_min_lead_minutes: 180 });
    await api.db.manager.insert(TimeOff, {
      employee_id: employee.id,
      type: 'OTHER',
      starts_at: at(2, '12:00'),
      ends_at: at(2, '15:00'),
    });
    await visit(at(3, '10:00'));
    const soon = new Date(Math.ceil(Date.now() / 900_000) * 900_000 + 3_600_000).toISOString();
    for (const time of [
      at(-1, '10:00'),
      soon,
      at(61, '10:00'),
      at(1, '08:00'),
      at(1, '17:15'),
      at(1, '10:05'),
      at(2, '11:15'),
      at(2, '14:45'),
      at(3, '10:15'),
      '9999-12-31T10:00:00Z',
    ]) {
      expect([time, ...answer(await book(client, time))]).toEqual([time, ...NOT_FREE]);
    }
    expect(answer(await book(client, at(2, '11:00')))).toEqual(CREATED);
  });

  it('agrees with the free times for a whole week', async () => {
    const { book, free, visit, employee, procedure } = await salon();
    const client = await person();
    await api.db.manager.update(Procedure, procedure.id, {
      duration_min: 85,
      buffer_after_min: 20,
    });
    const hours: [string, string][] = [
      ['09:00', '14:00'],
      ['10:10', '18:00'],
      ['07:00', '12:35'],
      ['12:00', '20:00'],
      ['09:30', '16:45'],
      ['09:00', '18:00'],
    ];
    for (const [index, [start, end]] of hours.entries()) {
      await api.db.manager.insert(EmployeeShiftTemplate, {
        employee_id: employee.id,
        weekday: index + 1,
        start,
        end,
      });
    }
    for (const [days, time] of [
      [1, '10:20'],
      [2, '12:05'],
      [4, '13:35'],
      [6, '11:00'],
    ] as const) {
      await visit(at(days, time));
    }
    const offered = (await free(1, 7)).flatMap(({ starts_at }) => starts_at);
    expect(offered.length).toBeGreaterThan(30);
    for (const starts_at of offered) {
      const booked = await book(client, starts_at);
      expect([starts_at, ...answer(booked)]).toEqual([starts_at, ...CREATED]);
      await api.db.manager.update(Appointment, booked.body.id, { status: 'CANCELLED' });
      const later = new Date(Date.parse(starts_at) + 300_000).toISOString();
      if (!offered.includes(later)) {
        expect([later, ...answer(await book(client, later))]).toEqual([later, ...NOT_FREE]);
      }
    }
  }, 60_000);

  it('answers a repeated booking with the first visit', async () => {
    const { book, business } = await salon();
    const client = await person();
    const first = await book(client, at(1, '10:00'));
    const again = await book(client, at(1, '10:00'));
    expect(again.status).toBe(201);
    expect(again.body).toEqual(first.body);
    expect(await api.db.manager.countBy(Appointment, { business_id: business.id })).toBe(1);
    // For somebody else it is taken.
    expect(answer(await book(await person(), at(1, '10:00')))).toEqual(NOT_FREE);
    // A cancelled one is not "the same visit".
    await api.db.manager.update(Appointment, first.body.id, { status: 'CANCELLED' });
    expect((await book(client, at(1, '10:00'))).body.id).not.toBe(first.body.id);
  });

  it('allows 5 upcoming online visits in one business', async () => {
    const [one, other] = [await salon(), await salon()];
    const client = await person();
    for (let days = 1; days <= 5; days++) {
      expect(answer(await one.book(client, at(days, '10:00')))).toEqual(CREATED);
    }
    const sixth = () => one.book(client, at(6, '10:00'));
    expect(answer(await sixth())).toEqual([409, 'BOOKING_LIMIT_REACHED']);
    // The answer to a repeated one does not change.
    expect(answer(await one.book(client, at(5, '10:00')))).toEqual(CREATED);
    expect(answer(await other.book(client, at(6, '10:00')))).toEqual(CREATED);
    // Those of the staff do not count.
    const where = { business_id: one.business.id, starts_at: new Date(at(1, '10:00')) };
    await api.db.manager.update(Appointment, where, { source: 'MANUAL' });
    expect(answer(await sixth())).toEqual(CREATED);
  });

  it('plans messages only for a booked visit', async () => {
    const { book, business } = await salon();
    const { manager } = api.db;
    await manager.update(
      Employee,
      { business_id: business.id, role: 'MANAGER' },
      { phone: uniquePhone() },
    );
    await manager.insert(ReminderSettings, {
      business_id: business.id,
      offsets: [60],
      channels: ['SMS'],
      copy_to_roles: ['MANAGER'],
    });
    const client = await person();
    const refused = await book(client, at(1, '10:05'));
    expect(refused.status).toBe(409);
    const { body } = await book(client, at(1, '10:00'));
    const planned = await manager.findBy(Notification, { appointment_id: body.id });
    expect(planned.map(({ template }) => template).sort()).toEqual([
      'appointment_reminder',
      'staff_appointment_created',
    ]);
  });
});

describe('guests without a sender of codes', () => {
  it('cannot ask for a code or book', async () => {
    const { path, input } = await salon();
    const guest = { first_name: 'Iryna', phone: uniquePhone(), code: '123456' };
    const code = await api.send('post', '/bookings/guest/code', {
      body: { phone: guest.phone, locale: 'en' },
    });
    const book = await api.send('post', '/bookings/guest', {
      body: input(at(1, '10:00'), guest),
    });
    for (const response of [code, book]) {
      expect(answer(response)).toEqual([503, 'GUEST_BOOKING_UNAVAILABLE']);
    }
    expect((await get(`${path}/booking`)).body.guest_booking).toBe(false);
  });
});
