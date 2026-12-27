import type { Statistics } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Employee, Procedure } from '../database/entities';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { people } from '../test/people';
import { salons } from '../test/salon';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const make = factories(() => api.db);
const salon = salons(() => api);
const { person } = people(() => api);

/** An instant of 2026, given as Kyiv winter time (UTC+2). */
const kyiv = (day: string, time = '12:00') => `2026-${day}T${time}:00+02:00`;

async function setup() {
  const parts = await salon();
  const url = `${parts.url}/statistics`;
  const read = async (query = 'view=week&date=2026-03-04') => {
    const response = await parts.user.get(`${url}?${query}`);
    expect(response.status).toBe(200);
    return response.body as Statistics;
  };
  return { ...parts, url, read };
}

describe('statistics of a period', () => {
  it('counts scheduled and completed visits, and the money of completed ones', async () => {
    const { read, visit, business } = await setup();
    await visit(kyiv('03-02'), { status: 'COMPLETED', price: 50000 });
    await visit(kyiv('03-03'), { price: 30000 });
    await visit(kyiv('03-04'), { status: 'CANCELLED' });
    await visit(kyiv('03-05'), { status: 'NO_SHOW' });
    const statistics = await read();
    expect(statistics).toMatchObject({
      from: '2026-03-02',
      to: '2026-03-08',
      currency: business.currency,
      revenue: 50000,
      visits: 2,
      previous_revenue: 0,
      previous_visits: 0,
    });
    expect(statistics.points).toHaveLength(7);
    expect(statistics.points.slice(0, 3)).toEqual([
      { date: '2026-03-02', revenue: 50000, visits: 1 },
      { date: '2026-03-03', revenue: 0, visits: 1 },
      { date: '2026-03-04', revenue: 0, visits: 0 },
    ]);
  });

  it('keeps the price of the visit after the procedure changes', async () => {
    const { read, visit, procedure } = await setup();
    await visit(kyiv('03-02'), { status: 'COMPLETED' });
    await api.db.manager.update(Procedure, procedure.id, { price: 1 });
    expect((await read()).revenue).toBe(80000);
  });

  it('takes the local date of the business', async () => {
    const { read, visit } = await setup();
    // Monday 00:30 in Kyiv is Sunday in UTC.
    await visit(kyiv('03-02', '00:30'));
    // The last and first minutes around the period.
    await visit(kyiv('03-08', '22:00'));
    await visit(kyiv('03-09', '00:00'));
    const statistics = await read();
    expect(statistics.visits).toBe(2);
    expect(statistics.points[0]!.visits).toBe(1);
    expect(statistics.points[6]!.visits).toBe(1);
    expect(statistics.previous_visits).toBe(0);
  });

  it('counts the whole previous month', async () => {
    const { read, visit } = await setup();
    await visit(kyiv('02-01', '00:00'), { status: 'COMPLETED' });
    await visit(kyiv('02-28', '22:00'));
    await visit(kyiv('01-31'));
    const statistics = await read('view=month&date=2026-03-15');
    expect(statistics).toMatchObject({ previous_visits: 2, previous_revenue: 80000, visits: 0 });
  });

  it('splits a month into parts of 7 days', async () => {
    const { read, visit } = await setup();
    await visit(kyiv('03-07'));
    await visit(kyiv('03-08'));
    await visit(kyiv('03-31'));
    const march = await read('view=month&date=2026-03-15');
    expect(march.points.map(({ date, visits }) => [date, visits])).toEqual([
      ['2026-03-01', 1],
      ['2026-03-08', 1],
      ['2026-03-15', 0],
      ['2026-03-22', 0],
      ['2026-03-29', 1],
    ]);
    expect((await read('view=month&date=2026-02-01')).points).toHaveLength(4);
  });

  it('adds up sums above the limit of one price', async () => {
    const { read, visit } = await setup();
    await visit(kyiv('03-02'), { status: 'COMPLETED', price: 2_000_000_000 });
    await visit(kyiv('03-03'), { status: 'COMPLETED', price: 2_000_000_000 });
    expect((await read()).revenue).toBe(4_000_000_000);
  });
});

describe('popular procedures and top employees', () => {
  it('lists 5 procedures by visits and then by name, also deleted ones', async () => {
    const { read, visit, business, employee } = await setup();
    const names = ['Є', 'Д', 'Г', 'В', 'Б', 'А'];
    for (const [i, name] of names.entries()) {
      const procedure = await make.procedure(business.id, { name });
      await visit(kyiv('03-02', `${8 + i * 2}:00`.padStart(5, '0')), {
        procedure_id: procedure.id,
        employee_id: employee.id,
      });
      if (name === 'Є') {
        await visit(kyiv('03-03'), { procedure_id: procedure.id });
        await api.db.manager.update(Procedure, procedure.id, {
          deleted_at: new Date(),
          status: 'INACTIVE',
        });
      }
    }
    const { procedures } = await read();
    expect(procedures.map(({ name, visits }) => [name, visits])).toEqual([
      ['Є', 2],
      ['А', 1],
      ['Б', 1],
      ['В', 1],
      ['Г', 1],
    ]);
  });

  it('orders employees by revenue, then by visits, and keeps deleted ones', async () => {
    const { read, visit, employee, colleague, manager } = await setup();
    await visit(kyiv('03-02', '09:00'), { employee_id: colleague.employee_id });
    await visit(kyiv('03-02', '11:00'), { employee_id: colleague.employee_id });
    await visit(kyiv('03-02', '13:00'), { employee_id: manager.employee_id });
    await visit(kyiv('03-03'), { status: 'COMPLETED' });
    await api.db.manager.update(Employee, employee.id, {
      is_active: false,
      deleted_at: new Date(),
    });
    const { employees } = await read();
    expect(employees.map(({ id, revenue, visits }) => [id, revenue, visits])).toEqual([
      [employee.id, 80000, 1],
      [colleague.employee_id, 0, 2],
      [manager.employee_id, 0, 1],
    ]);
    expect(employees[0]).toMatchObject({ first_name: 'Olha', last_name: 'Koval' });
  });
});

describe('statistics of one employee', () => {
  it('limits every number to that employee', async () => {
    const { read, visit, colleague, business } = await setup();
    const other = await make.procedure(business.id, { name: 'Pedicure' });
    await visit(kyiv('03-02'), { status: 'COMPLETED' });
    await visit(kyiv('02-24'));
    await visit(kyiv('03-03'), {
      status: 'COMPLETED',
      price: 100,
      employee_id: colleague.employee_id,
      procedure_id: other.id,
    });
    const statistics = await read(
      `view=week&date=2026-03-04&employee_id=${colleague.employee_id}`,
    );
    expect(statistics).toMatchObject({ revenue: 100, visits: 1, previous_visits: 0 });
    expect(statistics.points.map(({ visits }) => visits)).toEqual([0, 1, 0, 0, 0, 0, 0]);
    expect(statistics.procedures.map(({ name }) => name)).toEqual(['Pedicure']);
    expect(statistics.employees.map(({ id }) => id)).toEqual([colleague.employee_id]);
  });

  it('answers a foreign or deleted employee as not found', async () => {
    const { user, url, employee } = await setup();
    const foreign = (await setup()).employee;
    const query = (id: string) => user.get(`${url}?view=week&date=2026-03-04&employee_id=${id}`);
    expect((await query(foreign.id)).status).toBe(404);
    await api.db.manager.update(Employee, employee.id, {
      is_active: false,
      deleted_at: new Date(),
    });
    expect((await query(employee.id)).status).toBe(404);
  });
});

describe('access to statistics', () => {
  it('is for the owner and managers of the business only', async () => {
    const { url, manager, colleague } = await setup();
    const query = `${url}?view=month&date=2026-03-04`;
    expect((await manager.get(query)).status).toBe(200);
    expect((await colleague.get(`${query}&employee_id=${colleague.employee_id}`)).status).toBe(403);
    expect((await (await person()).get(query)).status).toBe(404);
    expect((await api.send('get', query)).status).toBe(401);
  });

  it.each([
    'date=2026-03-04',
    'view=year&date=2026-03-04',
    'view=week',
    'view=week&date=2026-02-30',
    'view=week&date=9999-12-31',
    'view=week&date=2026-03-04&employee_id=me',
  ])('refuses %s', async (query) => {
    const { user, url } = await setup();
    expect((await user.get(`${url}?${query}`)).status).toBe(400);
  });
});
