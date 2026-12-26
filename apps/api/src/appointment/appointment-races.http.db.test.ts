import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Appointment, Client } from '../database/entities';
import { uniquePhone } from '../test/database';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer } from '../test/people';
import { inDays, salons } from '../test/salon';

let api: Api;
const make = factories(() => api.db);
const salon = salons(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const ROUNDS = 20;
const OK = [201, undefined];
const BUSY = [409, 'OVERLAP_CONFLICT'];

describe('two people at once', () => {
  it('book one time: one wins', async () => {
    const { manager, user, url, employee, procedure, client } = await salon();
    for (let round = 0; round < ROUNDS; round++) {
      const body = {
        employee_id: employee.id,
        procedure_id: procedure.id,
        client_id: client.id,
        starts_at: inDays(round + 1),
      };
      const results = await Promise.all(
        [manager, user].map((person) => person.post(`${url}/appointments`, body)),
      );
      expect(results.map(answer).sort()).toEqual([OK, BUSY]);
    }
  });

  it('book the same new phone: both visits belong to one new client', async () => {
    const { manager, user, url, business, employee, colleague, procedure } = await salon();
    for (let round = 0; round < ROUNDS; round++) {
      const phone = uniquePhone();
      const book = (person: typeof user, employee_id: string) =>
        person.post(`${url}/appointments`, {
          employee_id,
          procedure_id: procedure.id,
          new_client: { first_name: 'Ira', phone },
          starts_at: inDays(round + 1),
        });
      const results = await Promise.all([
        book(user, employee.id),
        book(manager as typeof user, colleague.employee_id),
      ]);
      expect(results.map(answer)).toEqual([OK, OK]);
      const { id } = await api.db.manager.findOneByOrFail(Client, {
        business_id: business.id,
        phone,
      });
      expect(results.map(({ body }) => body.client_id)).toEqual([id, id]);
    }
  });

  it('swap the employees of two visits: a success or a conflict', async () => {
    const { manager, user, url, visit, employee, colleague } = await salon();
    for (let round = 0; round < ROUNDS; round++) {
      const starts_at = inDays(round + 1);
      const first = await visit(starts_at);
      const second = await visit(starts_at, { employee_id: colleague.employee_id });
      const results = await Promise.all([
        user.patch(`${url}/appointments/${first.id}`, { employee_id: colleague.employee_id }),
        manager.patch(`${url}/appointments/${second.id}`, { employee_id: employee.id }),
      ]);
      for (const result of results) {
        expect([[200, undefined], BUSY]).toContainEqual(answer(result));
      }
    }
  });

  it('complete and cancel one visit: one wins', async () => {
    const { manager, user, url, visit } = await salon();
    for (let round = 0; round < ROUNDS; round++) {
      const { id } = await visit(inDays(-round - 1));
      const results = await Promise.all([
        user.patch(`${url}/appointments/${id}/status`, { status: 'COMPLETED' }),
        manager.patch(`${url}/appointments/${id}/status`, { status: 'CANCELLED' }),
      ]);
      expect(results.map(answer).sort()).toEqual([
        [200, undefined],
        [409, 'ILLEGAL_STATUS_TRANSITION'],
      ]);
    }
  });

  it('change the phone of a client and move the visit: one reminder, to the new phone', async () => {
    const { manager, user, url, employee, procedure, client, remind } = await salon();
    await remind();
    await api.db.manager.update(Client, client.id, { phone: uniquePhone() });
    const { body } = await user.post(`${url}/appointments`, {
      employee_id: employee.id,
      procedure_id: procedure.id,
      client_id: client.id,
      starts_at: inDays(100),
    });
    for (let round = 0; round < ROUNDS; round++) {
      const phone = uniquePhone();
      const results = await Promise.all([
        user.patch(`${url}/clients/${client.id}`, { phone }),
        manager.patch(`${url}/appointments/${body.id}`, { starts_at: inDays(round + 3) }),
      ]);
      expect(results.map(({ status }) => status)).toEqual([200, 200]);
      const planned = (await api.db.query(
        `SELECT recipient_contact FROM notifications WHERE appointment_id = $1 AND status = 'PENDING'`,
        [body.id],
      )) as object[];
      expect(planned).toEqual([{ recipient_contact: phone }]);
    }
  });
});

describe('booking during a deletion', () => {
  it('of the employee: a visit and a refusal, or neither', async () => {
    const { manager, user, url, business, procedure, client, assign } = await salon();
    for (let round = 0; round < ROUNDS; round++) {
      const employee = await make.employee(business.id);
      await assign(employee.id);
      const [removed, booked] = await Promise.all([
        user.delete(`${url}/employees/${employee.id}`),
        manager.post(`${url}/appointments`, {
          employee_id: employee.id,
          procedure_id: procedure.id,
          client_id: client.id,
          starts_at: inDays(round + 1),
        }),
      ]);
      expect([
        [204, undefined, 422, 'EMPLOYEE_NOT_AVAILABLE'],
        [409, 'APPOINTMENTS_IN_THE_WAY', ...OK],
      ]).toContainEqual([...answer(removed), ...answer(booked)]);
    }
  });

  it('of the procedure: never an error of the server', async () => {
    const { manager, user, url, business, employee, client, assign } = await salon();
    for (let round = 0; round < ROUNDS; round++) {
      const procedure = await make.procedure(business.id);
      await assign(employee.id, procedure.id);
      const [removed, booked] = await Promise.all([
        user.delete(`${url}/procedures/${procedure.id}`),
        manager.post(`${url}/appointments`, {
          employee_id: employee.id,
          procedure_id: procedure.id,
          client_id: client.id,
          starts_at: inDays(round + 1),
        }),
      ]);
      expect(removed.status).toBe(204);
      expect([OK, [422, 'PROCEDURE_NOT_AVAILABLE']]).toContainEqual(answer(booked));
    }
  });

  it('of the business: the visit is cancelled or refused', async () => {
    for (let round = 0; round < ROUNDS; round++) {
      const { manager, user, url, business, employee, procedure, client } = await salon();
      const [removed, booked] = await Promise.all([
        user.delete(url),
        manager.post(`${url}/appointments`, {
          employee_id: employee.id,
          procedure_id: procedure.id,
          client_id: client.id,
          starts_at: inDays(1),
        }),
      ]);
      expect(removed.status).toBe(204);
      expect([OK, [404, 'NOT_FOUND']]).toContainEqual(answer(booked));
      const left = await api.db.manager.countBy(Appointment, {
        business_id: business.id,
        status: 'SCHEDULED',
      });
      expect(left).toBe(0);
    }
  });
});
