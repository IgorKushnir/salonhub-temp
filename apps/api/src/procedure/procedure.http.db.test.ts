import { type StaffProcedure, StaffProcedureSchema } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Appointment,
  Category,
  EmployeeProcedure,
  Procedure,
  ProcedureGroup,
} from '../database/entities';
import { uniqueSlug } from '../test/database';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';
import { ProcedureService } from './procedure.service';

let api: Api;
const make = factories(() => api.db);
const { owner, staff } = people(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const input = async (values: object = {}) => ({
  name: '  Французький манікюр ',
  group_id: (await make.group()).id,
  duration_min: 60,
  price_type: 'FIXED',
  price: 80000,
  ...values,
});
/** A business with one procedure created through the API. */
async function salon(values: object = {}) {
  const { user, business, url } = await owner();
  const employees = await Promise.all([make.employee(business.id), make.employee(business.id)]);
  const employee_ids = employees.map((employee) => employee.id);
  const response = await user.post(`${url}/procedures`, await input({ employee_ids, ...values }));
  expect(response.status).toBe(201);
  const procedure = response.body as StaffProcedure;
  const book = async (starts_at: string, status: Appointment['status']) =>
    make.appointment(
      {
        business,
        employee: employees[0]!,
        procedure: await stored(procedure.id),
        client: await make.client(business.id),
      },
      starts_at,
      { status },
    );
  return {
    user,
    business,
    list: `${url}/procedures`,
    url: `${url}/procedures/${procedure.id}`,
    procedure,
    employee_ids,
    book,
  };
}
const stored = (id: string) => api.db.manager.findOneByOrFail(Procedure, { id });
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const performers = async (procedure_id: string) =>
  (await api.db.manager.findBy(EmployeeProcedure, { procedure_id })).map((row) => row.employee_id);

describe('POST /businesses/:id/procedures', () => {
  it('creates an active procedure with its performers', async () => {
    const { procedure, business, employee_ids } = await salon();
    expect(StaffProcedureSchema.parse(procedure)).toEqual(procedure);
    expect(procedure).toMatchObject({
      business_id: business.id,
      name: 'Французький манікюр',
      status: 'ACTIVE',
      buffer_after_min: 0,
      online_booking: true,
      price: 80000,
      group: { id: procedure.group_id, name: { en: 'Name', ua: 'Назва' } },
    });
    expect([...procedure.employee_ids].sort()).toEqual([...employee_ids].sort());
    expect(procedure).not.toHaveProperty('deleted_at');
  });

  it('refuses a missing or inactive group, and one of an inactive category', async () => {
    const { user, business, list } = await salon();
    const [group, orphan] = [await make.group(), await make.group()];
    await api.db.manager.update(ProcedureGroup, group.id, { is_active: false });
    await api.db.manager.update(Category, orphan.category_id, { is_active: false });
    for (const group_id of [group.id, orphan.id, business.id]) {
      const response = await user.post(list, await input({ group_id }));
      expect(answer(response)).toEqual([422, 'GROUP_NOT_AVAILABLE']);
    }
  });

  it('saves nothing when a performer is foreign or deleted', async () => {
    const { user, business, list, employee_ids } = await salon();
    const foreign = await make.employee((await make.business()).id);
    const deleted = await make.employee(business.id, { is_active: false, deleted_at: new Date() });
    for (const { id } of [foreign, deleted]) {
      const body = await input({ employee_ids: [employee_ids[0], id] });
      expect(answer(await user.post(list, body))).toEqual([422, 'OTHER_BUSINESS']);
    }
    expect(await api.db.manager.countBy(Procedure, { business_id: business.id })).toBe(1);
  });

  it.each([
    ['name', { name: ' ' }],
    ['duration', { duration_min: 0 }],
    ['status', { status: 'PENDING' }],
    ['business', { business_id: '3f2b8c1e-5d47-4a9b-8c6d-1e2f3a4b5c6d' }],
  ])('rejects a wrong %s', async (_, values) => {
    const { user, list } = await salon();
    expect((await user.post(list, await input(values))).status).toBe(400);
  });
});

describe('GET /businesses/:id/procedures', () => {
  it('returns every status, ordered by category, group and name', async () => {
    const { user, business, url } = await owner();
    const { manager } = api.db;
    const name = { en: 'Name', ua: 'Назва' };
    const category = async (sort: number) =>
      (await manager.save(manager.create(Category, { slug: uniqueSlug('c'), name, sort }))).id;
    const group = async (category_id: string, sort: number) =>
      (
        await manager.save(
          manager.create(ProcedureGroup, { category_id, slug: uniqueSlug('g'), name, sort }),
        )
      ).id;
    const [late, early] = [await category(2), await category(1)];
    const [last, second, first] = [
      await group(late, 0),
      await group(early, 2),
      await group(early, 1),
    ];
    const add = (group_id: string, title: string, values: object = {}) =>
      make.procedure(business.id, { group_id, name: title, ...values });
    await add(last, 'A');
    await add(second, 'B');
    await add(first, 'D', { status: 'INACTIVE' });
    await add(first, 'C');
    await add(first, 'Deleted', { status: 'INACTIVE', deleted_at: new Date() });
    // Admins may switch off what a business already uses.
    await manager.update(Category, late, { is_active: false });

    const { body } = await user.get(`${url}/procedures`);
    expect(body.map((item: StaffProcedure) => [item.name, item.status])).toEqual([
      ['C', 'ACTIVE'],
      ['D', 'INACTIVE'],
      ['B', 'ACTIVE'],
      ['A', 'ACTIVE'],
    ]);
    expect(body[3].category).toEqual({ id: late, name });
  });
});

describe('PATCH /businesses/:id/procedures/:id', () => {
  it('changes only what was sent', async () => {
    const { user, url, procedure } = await salon();
    const { body } = await user.patch(url, { name: 'New name' });
    expect(body).toEqual({ ...procedure, name: 'New name' });
    expect((await user.patch(url, {})).body).toEqual(body);
    expect((await user.get(url)).body).toEqual(body);
  });

  it('changes the price with its type', async () => {
    const { user, url } = await salon();
    expect((await user.patch(url, { price: 90000 })).status).toBe(400);
    expect((await user.patch(url, { price_type: 'FROM', price: 90000 })).body.price).toBe(90000);
    expect((await user.patch(url, { price_type: 'FREE' })).body).toMatchObject({
      price_type: 'FREE',
      price: null,
    });
  });

  it('keeps the current group when it is off, but does not accept another one', async () => {
    const { user, url, procedure } = await salon();
    const other = await make.group();
    for (const id of [procedure.group_id, other.id]) {
      await api.db.manager.update(ProcedureGroup, id, { is_active: false });
    }
    const same = { name: 'New name', group_id: procedure.group_id };
    expect((await user.patch(url, same)).status).toBe(200);
    const response = await user.patch(url, { group_id: other.id });
    expect(answer(response)).toEqual([422, 'GROUP_NOT_AVAILABLE']);
  });

  it('replaces the performers and keeps personal prices', async () => {
    const { user, business, url, procedure, employee_ids } = await salon();
    const [stays] = employee_ids;
    const pair = { employee_id: stays!, procedure_id: procedure.id };
    await api.db.manager.update(EmployeeProcedure, pair, { price: 120000, duration_min: 90 });
    const added = await make.employee(business.id);
    const saved = await user.patch(url, { employee_ids: [stays, added.id] });
    expect([...saved.body.employee_ids].sort()).toEqual([stays, added.id].sort());
    expect(await api.db.manager.findOneBy(EmployeeProcedure, pair)).toMatchObject({
      price: 120000,
      duration_min: 90,
    });
    // The same assignment is visible from the other side.
    const employee = await user.get(`/businesses/${business.id}/employees/${added.id}`);
    expect(employee.body.procedure_ids).toEqual([procedure.id]);

    expect((await user.patch(url, { employee_ids: [stays, stays] })).status).toBe(400);
    expect((await user.patch(url, { employee_ids: [] })).body.employee_ids).toEqual([]);
  });

  it('switches off and on, and leaves appointments alone', async () => {
    const { user, business, url, procedure, book } = await salon();
    const visit = await book(inDays(1), 'SCHEDULED');
    const row = () => api.db.manager.findOneByOrFail(Appointment, { id: visit.id });
    const before = await row();
    const offered = async () =>
      (await api.app.get(ProcedureService).listBookable(business.id)).map(({ id }) => id);
    expect(await offered()).toEqual([procedure.id]);

    expect((await user.patch(url, { status: 'INACTIVE' })).body.status).toBe('INACTIVE');
    expect(await offered()).toEqual([]);
    expect((await user.patch(url, { status: 'ACTIVE' })).body).toEqual(procedure);
    expect(await offered()).toEqual([procedure.id]);

    await user.patch(url, { price_type: 'FIXED', price: 1, duration_min: 5, name: 'Other' });
    expect(await row()).toEqual(before);
  });
});

describe('DELETE /businesses/:id/procedures/:id', () => {
  it('removes a procedure that nobody booked', async () => {
    const { user, url, procedure } = await salon();
    expect((await user.delete(url)).status).toBe(204);
    expect(await api.db.manager.existsBy(Procedure, { id: procedure.id })).toBe(false);
    expect(await performers(procedure.id)).toEqual([]);
  });

  it.each([
    ['past', -7, 'COMPLETED'],
    ['upcoming', 1, 'SCHEDULED'],
    ['cancelled', -7, 'CANCELLED'],
  ] as const)('keeps the record for a %s visit', async (_, days, status) => {
    const { user, business, list, url, procedure, employee_ids, book } = await salon();
    const visit = await book(inDays(days), status);
    const row = () => api.db.manager.findOneByOrFail(Appointment, { id: visit.id });
    const before = await row();

    expect((await user.delete(url)).status).toBe(204);

    expect(await row()).toEqual(before);
    expect(await stored(procedure.id)).toMatchObject({
      name: procedure.name,
      status: 'INACTIVE',
      deleted_at: expect.any(Date) as Date,
    });
    expect(await performers(procedure.id)).toEqual([]);
    expect((await user.get(list)).body).toEqual([]);
    for (const response of [
      await user.get(url),
      await user.patch(url, { status: 'ACTIVE' }),
      await user.delete(url),
    ]) {
      expect(response.status).toBe(404);
    }
    const employee = `/businesses/${business.id}/employees/${employee_ids[0]}`;
    const response = await user.patch(employee, { procedure_ids: [procedure.id] });
    expect(answer(response)).toEqual([422, 'OTHER_BUSINESS']);
  });

  it('does not block an employee saved at the same moment', async () => {
    const { user, business, url, procedure, employee_ids } = await salon();
    const manager = await staff(business.id, 'MANAGER');
    const employee = `/businesses/${business.id}/employees/${employee_ids[0]}`;
    for (let round = 0; round < 5; round++) {
      const responses = await Promise.all([
        user.patch(url, { employee_ids }),
        manager.patch(employee, { procedure_ids: [procedure.id] }),
      ]);
      expect(responses.map((response) => response.status)).toEqual([200, 200]);
    }
  });
});
