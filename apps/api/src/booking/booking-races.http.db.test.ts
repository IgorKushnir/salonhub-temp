import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Appointment, Business, Client, Employee } from '../database/entities';
import { at, onlineSalons } from '../test/booking';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const salon = onlineSalons(() => api);
const { person } = people(() => api);
const ROUNDS = 20;
const OK = [201, undefined];
const TAKEN = [409, 'TIME_NOT_AVAILABLE'];

const scheduled = (business_id: string) =>
  api.db.manager.countBy(Appointment, { business_id, status: 'SCHEDULED' });
const cancelAll = (business_id: string) =>
  api.db.manager.update(Appointment, { business_id }, { status: 'CANCELLED' });

describe('online bookings at once', () => {
  it('of two people for one time: one wins', async () => {
    const { book, business } = await salon();
    const people = [await person(), await person()];
    for (let round = 0; round < ROUNDS; round++) {
      const results = await Promise.all(people.map((one) => book(one, at(round + 1, '10:00'))));
      expect(results.map(answer).sort()).toEqual([OK, TAKEN]);
      expect(await scheduled(business.id)).toBe(1);
      await cancelAll(business.id);
    }
  });

  it('of a new person with two employees: both succeed for one client', async () => {
    const { book, business, colleague } = await salon();
    for (let round = 0; round < ROUNDS; round++) {
      const one = await person();
      const results = await Promise.all([
        book(one, at(round + 1, '10:00')),
        book(one, at(round + 1, '10:00'), { employee_id: colleague.employee_id }),
      ]);
      expect(results.map(answer)).toEqual([OK, OK]);
      const where = { business_id: business.id, user_id: one.id };
      expect(await api.db.manager.countBy(Client, where)).toBe(1);
    }
  });

  it('of one person who has 4 visits: one is over the limit', async () => {
    const { book, business, colleague } = await salon();
    const one = await person();
    for (let round = 0; round < ROUNDS; round++) {
      for (let days = 1; days <= 4; days++) await book(one, at(days, '10:00'));
      const results = await Promise.all([
        book(one, at(6, '10:00')),
        book(one, at(6, '14:00'), { employee_id: colleague.employee_id }),
      ]);
      expect(results.map(answer).sort()).toEqual([OK, [409, 'BOOKING_LIMIT_REACHED']]);
      await cancelAll(business.id);
    }
  });

  it('sent twice by one person: one visit in both answers', async () => {
    const { book, business } = await salon();
    const one = await person();
    for (let round = 0; round < ROUNDS; round++) {
      const results = await Promise.all([1, 2].map(() => book(one, at(round + 1, '10:00'))));
      expect(results.map(answer)).toEqual([OK, OK]);
      expect(results[0]!.body.id).toBe(results[1]!.body.id);
      await cancelAll(business.id);
    }
  });
});

describe('an online booking at the same time as', () => {
  it('the business is hidden: booked or not found', async () => {
    const { book, business, manage, user } = await salon();
    const one = await person();
    for (let round = 0; round < ROUNDS; round++) {
      const [booked, hidden] = await Promise.all([
        book(one, at(round + 1, '10:00')),
        user.post(`${manage}/hide`),
      ]);
      expect(hidden.status).toBeLessThan(300);
      expect([OK, [404, 'NOT_FOUND']]).toContainEqual(answer(booked));
      await cancelAll(business.id);
      await api.db.manager.update(Business, business.id, { status: 'PUBLISHED' });
    }
  });

  it('the employee is switched off: booked or refused', async () => {
    const { book, business, manage, user, employee } = await salon();
    const one = await person();
    for (let round = 0; round < ROUNDS; round++) {
      const [booked, changed] = await Promise.all([
        book(one, at(round + 1, '10:00')),
        user.patch(`${manage}/employees/${employee.id}`, { is_active: false }),
      ]);
      expect(changed.status).toBeLessThan(500);
      expect([OK, [422, 'EMPLOYEE_NOT_AVAILABLE']]).toContainEqual(answer(booked));
      await cancelAll(business.id);
      await api.db.manager.update(Employee, employee.id, { is_active: true });
    }
  });

  it('the staff record a visit: one wins', async () => {
    const { book, business, manage, user, employee, procedure, client } = await salon();
    const one = await person();
    for (let round = 0; round < ROUNDS; round++) {
      const starts_at = at(round + 1, '10:00');
      const results = await Promise.all([
        book(one, starts_at),
        user.post(`${manage}/appointments`, {
          employee_id: employee.id,
          procedure_id: procedure.id,
          client_id: client.id,
          starts_at,
        }),
      ]);
      expect([
        [OK, [409, 'OVERLAP_CONFLICT']],
        [TAKEN, OK],
      ]).toContainEqual(results.map(answer));
      expect(await scheduled(business.id)).toBe(1);
      await cancelAll(business.id);
    }
  });

  it('their client record is deleted: always booked', async () => {
    const { book, business, manage, user } = await salon();
    for (let round = 0; round < ROUNDS; round++) {
      const one = await person();
      const { id } = await api.db.manager.save(
        api.db.manager.create(Client, {
          business_id: business.id,
          first_name: 'Ira',
          email: one.email,
        }),
      );
      const [booked, removed] = await Promise.all([
        book(one, at(round + 1, '10:00')),
        user.delete(`${manage}/clients/${id}`),
      ]);
      expect(answer(booked)).toEqual(OK);
      expect([204, 409]).toContain(removed.status);
    }
  });
});
