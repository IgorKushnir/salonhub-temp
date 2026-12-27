import { type StaffEmployee, StaffEmployeeSchema } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Appointment,
  Employee,
  EmployeeInvite,
  EmployeeProcedure,
  EmployeeShift,
  EmployeeShiftTemplate,
  Media,
  Review,
} from '../database/entities';
import { ProcedureService } from '../procedure/procedure.service';
import { uniqueSlug } from '../test/database';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
const make = factories(() => api.db);
const { owner, person, staff } = people(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const uuid = '3f2b8c1e-5d47-4a9b-8c6d-1e2f3a4b5c6d';
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const day = (weekday: number, start = '09:00', end = '18:00') => ({ weekday, start, end });
const WEEK = [1, 2, 3, 4, 5].map((weekday) => day(weekday));

/** A business with two procedures and one employee created through the API. */
async function salon(values: object = {}) {
  const { user, business, url } = await owner();
  const procedures = [await make.procedure(business.id), await make.procedure(business.id)];
  const procedure_ids = procedures.map((procedure) => procedure.id);
  const response = await user.post(`${url}/employees`, {
    first_name: 'Olha',
    last_name: 'Koval',
    email: 'Olha@Example.com',
    procedure_ids,
    weekly_hours: WEEK,
    ...values,
  });
  expect(response.status).toBe(201);
  const employee = response.body as StaffEmployee;
  const book = async (starts_at: string, status: Appointment['status']) => {
    const client = await make.client(business.id);
    return make.appointment(
      {
        business,
        employee: await stored(employee.id),
        procedure: procedures[0]!,
        client,
      },
      starts_at,
      { status },
    );
  };
  return {
    user,
    business,
    business_url: url,
    list: `${url}/employees`,
    url: `${url}/employees/${employee.id}`,
    employee,
    procedure_ids,
    book,
  };
}
const stored = (id: string) => api.db.manager.findOneByOrFail(Employee, { id });
const ownRecord = async (business_id: string) =>
  api.db.manager.findOneByOrFail(Employee, { business_id, role: 'OWNER' });

describe('POST /businesses/:id/employees', () => {
  it('creates an active employee with procedures and hours', async () => {
    const { employee, business, procedure_ids } = await salon();
    expect(StaffEmployeeSchema.parse(employee)).toEqual(employee);
    expect(employee).toMatchObject({
      business_id: business.id,
      user_id: null,
      role: 'EMPLOYEE',
      bookable: true,
      is_active: true,
      email: 'olha@example.com',
      weekly_hours: WEEK,
      invite: null,
    });
    expect([...employee.procedure_ids].sort()).toEqual([...procedure_ids].sort());
    expect(employee).not.toHaveProperty('deleted_at');
  });

  it('leaves nothing behind when a procedure is foreign', async () => {
    const { user, business, list, procedure_ids } = await salon();
    const foreign = await make.procedure((await make.business()).id);
    const count = async () => [
      await api.db.manager.countBy(Employee, { business_id: business.id }),
      await api.db.manager.count(EmployeeShiftTemplate, {
        where: { employee: { business_id: business.id } },
      }),
    ];
    const before = await count();
    const response = await user.post(list, {
      first_name: 'Ira',
      last_name: 'Bila',
      procedure_ids: [procedure_ids[0], foreign.id],
      weekly_hours: WEEK,
    });
    expect(answer(response)).toEqual([422, 'OTHER_BUSINESS']);
    expect(await count()).toEqual(before);
  });

  it.each([
    ['owner role', { role: 'OWNER' }],
    ['repeated procedure', { procedure_ids: [1, 1].map(() => uuid) }],
    ['repeated weekday', { weekly_hours: [day(1), day(1, '19:00', '20:00')] }],
    ['inverted day', { weekly_hours: [day(1, '18:00', '09:00')] }],
    ['user', { user_id: uuid }],
  ])('rejects a %s', async (_, values) => {
    const { user, url } = await owner();
    const body = { first_name: 'Ira', last_name: 'Bila', ...values };
    expect(answer(await user.post(`${url}/employees`, body))).toEqual([400, 'VALIDATION_FAILED']);
  });
});

describe('GET /businesses/:id/employees', () => {
  it('lists everyone, the owner first and then by name', async () => {
    const { user, business, url } = await owner();
    const add = (first_name: string, values: object = {}) =>
      make.employee(business.id, { first_name, ...values });
    await add('Zoia');
    await add('Alla', { is_active: false });
    await add('Deleted', { is_active: false, deleted_at: new Date() });
    const { body } = await user.get(`${url}/employees`);
    expect(body.map((item: StaffEmployee) => [item.first_name, item.is_active])).toEqual([
      ['Anna', true],
      ['Alla', false],
      ['Zoia', true],
    ]);
  });

  it('gives the procedures and the employees of each other in a fixed order', async () => {
    const { user, business, business_url, list } = await salon();
    const make8 = <T>(one: () => Promise<T>) => Promise.all(Array.from({ length: 8 }, one));
    const ids = (rows: { id: string }[]) => rows.map(({ id }) => id).sort();
    const procedure_ids = ids(await make8(() => make.procedure(business.id)));
    const employee_ids = ids(await make8(() => make.employee(business.id)));
    const reversed = [...procedure_ids].reverse();
    // Written against the order, so that the order of the rows is not the expected one.
    for (const id of [...employee_ids].reverse()) {
      const saved = await user.patch(`${list}/${id}`, { procedure_ids: reversed });
      expect(saved.status).toBe(200);
    }
    const employee = (await user.get(`${list}/${employee_ids[0]}`)).body as StaffEmployee;
    expect(employee.procedure_ids).toEqual(procedure_ids);
    const { body } = await user.get(`${business_url}/procedures/${procedure_ids[0]}`);
    expect(body.employee_ids).toEqual(employee_ids);
  });

  it('shows invites only to owners and managers', async () => {
    const { user, business, list, url, employee } = await salon();
    await user.post(`${url}/invite`);
    const [manager, colleague] = [
      await staff(business.id, 'MANAGER'),
      await staff(business.id, 'EMPLOYEE'),
    ];
    const invited = async (reader: typeof user) => {
      const { body } = await reader.get(list);
      const found = (body as StaffEmployee[]).find((item) => item.id === employee.id);
      expect((await reader.get(url)).body).toEqual(found);
      return found!.invite;
    };
    expect(await invited(user)).toMatchObject({ status: 'PENDING', email: 'olha@example.com' });
    expect(await invited(manager)).toMatchObject({ status: 'PENDING' });
    expect(await invited(colleague)).toBeNull();
  });
});

describe('PATCH /businesses/:id/employees/:id', () => {
  it('changes only what was sent', async () => {
    const { user, url, employee } = await salon();
    const { body } = await user.patch(url, { position: 'Stylist' });
    expect(body).toEqual({ ...employee, position: 'Stylist' });
    expect((await user.patch(url, {})).body).toEqual(body);
    expect((await user.patch(url, { email: null })).body.email).toBeNull();
  });

  it('replaces the procedures and keeps personal prices', async () => {
    const { user, business, url, employee, procedure_ids } = await salon();
    const [a, b] = procedure_ids;
    const pair = { employee_id: employee.id, procedure_id: b! };
    await api.db.manager.update(EmployeeProcedure, pair, { price: 120000, duration_min: 90 });
    const c = (await make.procedure(business.id)).id;
    const saved = await user.patch(url, { procedure_ids: [b, c] });
    expect([...saved.body.procedure_ids].sort()).toEqual([b, c].sort());
    expect(saved.body.procedure_ids).not.toContain(a);
    expect(await api.db.manager.findOneBy(EmployeeProcedure, pair)).toMatchObject({
      price: 120000,
      duration_min: 90,
    });
    expect((await user.patch(url, { procedure_ids: [] })).body.procedure_ids).toEqual([]);
  });

  it('replaces the week, ordered from Monday, and leaves shifts alone', async () => {
    const { user, url, employee } = await salon();
    const shift = await api.db.manager.save(
      api.db.manager.create(EmployeeShift, {
        employee_id: employee.id,
        date: '2026-03-02',
        start: '09:00',
        end: '18:00',
      }),
    );
    const { body } = await user.patch(url, { weekly_hours: [day(7), day(2, '10:00')] });
    expect(body.weekly_hours).toEqual([day(2, '10:00'), day(7)]);
    for (const wrong of [
      [day(1), day(1, '19:00', '20:00')],
      [day(1), day(3, '18:00', '09:00')],
    ]) {
      expect((await user.patch(url, { weekly_hours: wrong })).status).toBe(400);
    }
    expect((await user.get(url)).body.weekly_hours).toEqual(body.weekly_hours);
    expect(await api.db.manager.findOneBy(EmployeeShift, { id: shift.id })).toMatchObject({
      start: '09:00',
      end: '18:00',
    });
    expect((await user.patch(url, { weekly_hours: [] })).body.weekly_hours).toEqual([]);
  });

  it('never mixes two simultaneous weeks', async () => {
    const { user, url } = await salon();
    const save = (start: string) =>
      user.patch(url, { weekly_hours: [1, 2, 3].map((weekday) => day(weekday, start)) });
    const responses = await Promise.all([save('08:00'), save('10:00')]);
    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    const { weekly_hours } = (await user.get(url)).body as StaffEmployee;
    expect(weekly_hours).toHaveLength(3);
    expect(new Set(weekly_hours.map((hours) => hours.start)).size).toBe(1);
  });

  it('lets an employee change only their own hours', async () => {
    const { business, list, url, employee } = await salon();
    const self = await staff(business.id, 'EMPLOYEE');
    const own = `${list}/${self.employee_id}`;
    expect((await self.patch(own, { weekly_hours: WEEK })).body.weekly_hours).toEqual(WEEK);
    for (const [address, body] of [
      [own, { position: 'Boss' }],
      [own, { weekly_hours: [], position: 'Boss' }],
      [own, { procedure_ids: [] }],
      [url, { weekly_hours: [] }],
    ] as const) {
      expect(answer(await self.patch(address, body))).toEqual([403, 'FORBIDDEN']);
    }
    expect((await self.get(own)).body).toMatchObject({ position: null, weekly_hours: WEEK });
    expect((await self.get(url)).body.weekly_hours).toEqual(employee.weekly_hours);
  });

  it("protects the owner's record and one's own role and status", async () => {
    const { user, business, list } = await salon();
    const manager = await staff(business.id, 'MANAGER');
    const record = await ownRecord(business.id);
    const ownerUrl = `${list}/${record.id}`;
    const managerUrl = `${list}/${manager.employee_id}`;
    expect((await manager.patch(ownerUrl, { phone: '+380501234567' })).status).toBe(403);
    for (const [who, address, body] of [
      [user, ownerUrl, { is_active: false }],
      [user, ownerUrl, { role: 'MANAGER' }],
      [manager, managerUrl, { role: 'EMPLOYEE' }],
      [manager, managerUrl, { is_active: false }],
    ] as const) {
      expect(answer(await who.patch(address, body))).toEqual([409, 'OWN_RECORD']);
    }
    expect(await stored(record.id)).toEqual(record);
    // A form may send the values that stay the same.
    const same = { role: 'MANAGER', is_active: true, position: 'Administrator' };
    expect((await manager.patch(managerUrl, same)).status).toBe(200);
    expect((await user.patch(ownerUrl, { is_active: true, position: 'Founder' })).status).toBe(200);
    expect((await user.patch(managerUrl, { role: 'EMPLOYEE' })).body.role).toBe('EMPLOYEE');
    expect((await user.patch(managerUrl, { role: 'OWNER' })).status).toBe(400);
  });

  it('keeps a solo master bookable', async () => {
    const { user, business, url } = await owner({ type: 'MASTER' });
    const record = await ownRecord(business.id);
    const colleague = await make.employee(business.id);
    const refused = await user.patch(`${url}/employees/${record.id}`, { bookable: false });
    expect(answer(refused)).toEqual([422, 'MASTER_MUST_BE_BOOKABLE']);
    const other = await user.patch(`${url}/employees/${colleague.id}`, { bookable: false });
    expect(other.body.bookable).toBe(false);
  });

  it('ends the access at once and gives it back', async () => {
    const { user, business, business_url, list } = await salon();
    const manager = await staff(business.id, 'MANAGER');
    const url = `${list}/${manager.employee_id}`;
    const procedure = await make.procedure(business.id);
    const set = { procedure_ids: [procedure.id], weekly_hours: WEEK };
    const before = (await user.patch(url, set)).body as StaffEmployee;
    const offered = async () =>
      (await api.app.get(ProcedureService).listBookable(business.id)).map(({ id }) => id);
    expect(await offered()).toContain(procedure.id);

    expect((await user.patch(url, { is_active: false })).body).toEqual({
      ...before,
      is_active: false,
    });
    expect((await manager.get(business_url)).status).toBe(404);
    expect((await manager.get(list)).status).toBe(404);
    expect(await offered()).not.toContain(procedure.id);

    expect((await user.patch(url, { is_active: true })).body).toEqual(before);
    expect((await manager.get(business_url)).body.my_role).toBe('MANAGER');
    expect(await offered()).toContain(procedure.id);
  });

  it('refuses to switch off somebody with upcoming visits', async () => {
    const { user, url, book, employee } = await salon();
    const [later, sooner] = [
      await book(inDays(9), 'SCHEDULED'),
      await book(inDays(2), 'SCHEDULED'),
    ];
    await book(inDays(3), 'CANCELLED');
    await book(inDays(-3), 'SCHEDULED');
    const response = await user.patch(url, { is_active: false, position: 'Former' });
    expect(answer(response)).toEqual([409, 'APPOINTMENTS_IN_THE_WAY']);
    expect(response.body.appointments.map(({ id }: Appointment) => id)).toEqual([
      sooner.id,
      later.id,
    ]);
    expect((await user.get(url)).body).toEqual(employee);
  });

  it('revokes the pending invite of an inactive employee', async () => {
    const { user, url } = await salon();
    const { token } = (await user.post(`${url}/invite`)).body as { token: string };
    expect((await user.patch(url, { is_active: false })).body.invite.status).toBe('REVOKED');
    const response = await (await person()).post('/invites/accept', { token });
    expect(answer(response)).toEqual([409, 'INVITE_NOT_VALID']);
    expect(answer(await user.post(`${url}/invite`))).toEqual([409, 'EMPLOYEE_INACTIVE']);
  });
});

describe('DELETE /businesses/:id/employees/:id', () => {
  const avatar = (owner_id: string) =>
    api.db.manager.insert(Media, {
      owner_type: 'EMPLOYEE',
      owner_id,
      kind: 'AVATAR',
      storage_key: uniqueSlug('key'),
    });

  it('removes every trace of an employee without history, but not the account', async () => {
    const { user, business, list, employee, url } = await salon();
    const member = await staff(business.id, 'EMPLOYEE');
    await avatar(employee.id);
    await user.post(`${url}/invite`);
    for (const id of [employee.id, member.employee_id]) {
      expect((await user.delete(`${list}/${id}`)).status).toBe(204);
      const tables = (await api.db.query(
        `SELECT tablename FROM pg_tables
         WHERE schemaname = 'public' AND tablename NOT IN ('migrations', 'spatial_ref_sys')`,
      )) as { tablename: string }[];
      for (const { tablename } of tables) {
        const [found] = (await api.db.query(
          `SELECT count(*)::int AS count FROM "${tablename}" AS row
           WHERE row::text LIKE '%' || $1 || '%'`,
          [id],
        )) as { count: number }[];
        expect(found?.count, tablename).toBe(0);
      }
    }
    expect((await member.get('/users/me')).status).toBe(200);
  });

  it('keeps the record of an employee with a past visit', async () => {
    const { user, list, url, employee, book } = await salon();
    const visit = await book(inDays(-7), 'COMPLETED');
    const row = () => api.db.manager.findOneByOrFail(Appointment, { id: visit.id });
    const before = await row();
    await avatar(employee.id);
    const { token } = (await user.post(`${url}/invite`)).body as { token: string };

    expect((await user.delete(url)).status).toBe(204);

    expect(await row()).toEqual(before);
    expect(await stored(employee.id)).toMatchObject({
      first_name: 'Olha',
      is_active: false,
      deleted_at: expect.any(Date) as Date,
    });
    const employee_id = employee.id;
    expect(await api.db.manager.countBy(EmployeeProcedure, { employee_id })).toBe(0);
    expect(await api.db.manager.countBy(Media, { owner_id: employee_id })).toBe(1);
    expect(await api.db.manager.findOneBy(EmployeeInvite, { employee_id })).toMatchObject({
      status: 'REVOKED',
    });
    expect((await user.get(list)).body).toHaveLength(1);
    for (const response of [
      await user.get(url),
      await user.patch(url, { is_active: true }),
      await user.delete(url),
      await user.post(`${url}/invite`),
    ]) {
      expect(response.status).toBe(404);
    }
    const guest = await person();
    expect(answer(await guest.post('/invites/accept', { token }))).toEqual([
      409,
      'INVITE_NOT_VALID',
    ]);
  });

  it('keeps the record of an employee with a review', async () => {
    const { user, url, business, employee, book } = await salon();
    const visit = await book(inDays(-7), 'COMPLETED');
    const colleague = await make.employee(business.id);
    // The visit was moved to a colleague afterwards.
    await api.db.manager.insert(Review, {
      appointment_id: visit.id,
      business_id: business.id,
      employee_id: employee.id,
      user_id: user.id,
      rating: 5,
    });
    await api.db.manager.update(Appointment, visit.id, { employee_id: colleague.id });
    expect((await user.delete(url)).status).toBe(204);
    expect((await stored(employee.id)).deleted_at).toBeInstanceOf(Date);
  });

  it('is refused while a visit is planned', async () => {
    const { user, url, employee, book } = await salon();
    const visit = await book(inDays(1), 'SCHEDULED');
    const response = await user.delete(url);
    expect(answer(response)).toEqual([409, 'APPOINTMENTS_IN_THE_WAY']);
    expect(response.body.appointments).toMatchObject([{ id: visit.id }]);
    expect((await user.get(url)).body).toEqual(employee);
  });

  it("refuses the owner's and one's own record", async () => {
    const { user, business, list } = await salon();
    const manager = await staff(business.id, 'MANAGER');
    const record = await ownRecord(business.id);
    expect((await manager.delete(`${list}/${record.id}`)).status).toBe(403);
    for (const [who, id] of [
      [user, record.id],
      [manager, manager.employee_id],
    ] as const) {
      expect(answer(await who.delete(`${list}/${id}`))).toEqual([409, 'OWN_RECORD']);
      expect((await stored(id)).deleted_at).toBeNull();
    }
  });

  it('ends the access, and the person can come back', async () => {
    const { user, business, business_url, list, book } = await salon();
    const member = await staff(business.id, 'EMPLOYEE');
    const visit = await book(inDays(-7), 'COMPLETED');
    await api.db.manager.update(Appointment, visit.id, { employee_id: member.employee_id });
    expect((await user.delete(`${list}/${member.employee_id}`)).status).toBe(204);
    expect((await member.get(business_url)).status).toBe(404);

    const body = { first_name: 'Olha', last_name: 'Koval', email: 'olha@example.com' };
    const again = (await user.post(list, body)).body as StaffEmployee;
    const { token } = (await user.post(`${list}/${again.id}/invite`)).body as { token: string };
    expect((await member.post('/invites/accept', { token })).status).toBe(200);
    expect((await member.get(business_url)).status).toBe(200);
    expect((await stored(again.id)).user_id).toBe(member.id);
    expect(await stored(member.employee_id)).toMatchObject({
      user_id: member.id,
      deleted_at: expect.any(Date) as Date,
    });
  });
});
