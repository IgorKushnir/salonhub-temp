import {
  type AppointmentStatus,
  type StaffAppointment,
  StaffAppointmentSchema,
} from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Appointment,
  Business,
  Client,
  Employee,
  Notification,
  Procedure,
} from '../database/entities';
import { uniquePhone } from '../test/database';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';
import { inDays, salons } from '../test/salon';

let api: Api;
const make = factories(() => api.db);
const { owner, person } = people(() => api);
const salon = salons(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const iso = (date: Date) => date.toISOString();
const later = (starts_at: string, minutes: number) =>
  new Date(Date.parse(starts_at) + minutes * 60_000).toISOString();
const clients = (business_id: string) => api.db.manager.countBy(Client, { business_id });
const pending = async (appointment_id: string) =>
  (await api.db.manager.findBy(Notification, { appointment_id, status: 'PENDING' })).map((row) =>
    iso(row.planned_at),
  );

/** The salon, with the body of a valid request. */
async function booking() {
  const base = await salon();
  const body = {
    employee_id: base.employee.id,
    procedure_id: base.procedure.id,
    client_id: base.client.id,
    starts_at: inDays(5),
  };
  const book = (values: object = {}) =>
    base.manager.post(`${base.url}/appointments`, { ...body, ...values });
  return { ...base, body, book };
}

describe('creating a visit', () => {
  it('computes the end, the pause and the price', async () => {
    const { book, body, business, manager } = await booking();
    const response = await book({ comment: ' Allergy ' });
    expect(response.status).toBe(201);
    expect(StaffAppointmentSchema.parse(response.body)).toEqual(response.body);
    expect(response.body).toMatchObject({
      ...body,
      business_id: business.id,
      ends_at: later(body.starts_at, 60),
      buffer_end_at: later(body.starts_at, 70),
      price: 80000,
      currency: 'UAH',
      status: 'SCHEDULED',
      source: 'MANUAL',
      comment: 'Allergy',
      created_by: manager.id,
      client: { first_name: 'Ira', last_name: null, phone: null, is_deleted: false },
      employee: { first_name: 'Olha', last_name: 'Koval' },
      procedure: { name: 'Manicure' },
      creator: { first_name: 'Anna', last_name: 'Koval', is_deleted: false },
    });
    // A manager may read the note of the client, but it is not a part of the visit.
    expect(response.body.client).not.toHaveProperty('notes');
  });

  it.each(['price', 'ends_at', 'currency', 'business_id'])('refuses %s', async (field) => {
    const { book } = await booking();
    expect((await book({ [field]: 1 })).status).toBe(400);
  });

  it('refuses a taken time together with the new client', async () => {
    const { book, body, business } = await booking();
    expect((await book()).status).toBe(201);
    const before = await clients(business.id);
    const response = await book({
      client_id: undefined,
      new_client: { first_name: 'New', phone: uniquePhone() },
      starts_at: later(body.starts_at, 65),
    });
    expect(answer(response)).toEqual([409, 'OVERLAP_CONFLICT']);
    expect(await clients(business.id)).toBe(before);
    expect((await book({ starts_at: later(body.starts_at, 70) })).status).toBe(201);
  });

  it('ignores the limits of online booking and the business hours', async () => {
    const { book, business, colleague } = await booking();
    await api.db.manager.update(Business, business.id, {
      booking_min_lead_minutes: 1440,
      booking_max_horizon_days: 30,
    });
    for (const [employee_id, starts_at] of [
      [undefined, later(inDays(0), 10)],
      [undefined, inDays(60)],
      [colleague.employee_id, `${inDays(3).slice(0, 10)}T03:00:00.000Z`],
    ]) {
      expect((await book({ ...(employee_id && { employee_id }), starts_at })).status).toBe(201);
    }
  });

  it('records a visit of yesterday without a reminder', async () => {
    const { book, remind, business, client } = await booking();
    await remind();
    await api.db.manager.update(Client, client.id, { phone: uniquePhone() });
    const past = await book({ starts_at: inDays(-1) });
    expect(past.status).toBe(201);
    expect(await pending(past.body.id)).toEqual([]);
    const next = await book();
    expect(await pending(next.body.id)).toEqual([later(next.body.starts_at, -1440)]);
    expect(next.body.business_id).toBe(business.id);
  });

  it('keeps visits when the horizon gets shorter', async () => {
    const { book, url, user, manager } = await booking();
    const { body } = await book({ starts_at: inDays(60) });
    const response = await user.patch(url, { booking_max_horizon_days: 30 });
    expect(response.status).toBe(200);
    expect((await manager.get(`${url}/appointments/${body.id}`)).body.status).toBe('SCHEDULED');
  });

  it('accepts only an active employee of the business', async () => {
    const { book, business, assign } = await booking();
    const foreign = await make.employee((await make.business()).id);
    const inactive = await make.employee(business.id, { is_active: false });
    const deleted = await make.employee(business.id, { is_active: false, deleted_at: new Date() });
    await assign(inactive.id);
    for (const { id } of [foreign, inactive, deleted]) {
      expect(answer(await book({ employee_id: id }))).toEqual([422, 'EMPLOYEE_NOT_AVAILABLE']);
    }
    const hidden = await make.employee(business.id, { bookable: false });
    await assign(hidden.id);
    expect((await book({ employee_id: hidden.id })).status).toBe(201);
  });

  it('accepts only an active procedure of the business that the employee performs', async () => {
    const { book, business, employee, assign } = await booking();
    const foreign = await make.procedure((await make.business()).id);
    const inactive = await make.procedure(business.id, { status: 'INACTIVE' });
    const deleted = await make.procedure(business.id, {
      status: 'INACTIVE',
      deleted_at: new Date(),
    });
    await assign(employee.id, inactive.id);
    for (const { id } of [foreign, inactive, deleted]) {
      expect(answer(await book({ procedure_id: id }))).toEqual([422, 'PROCEDURE_NOT_AVAILABLE']);
    }
    const other = await make.procedure(business.id, { online_booking: false });
    expect(answer(await book({ procedure_id: other.id }))).toEqual([
      422,
      'PROCEDURE_NOT_PERFORMED',
    ]);
    await assign(employee.id, other.id, { price: 90000, duration_min: 30 });
    const booked = await book({ procedure_id: other.id });
    expect(booked.body).toMatchObject({ price: 90000, duration_min: 30 });
  });
});

describe('the client of a new visit', () => {
  it('is created from a name and an unknown phone', async () => {
    const { book } = await booking();
    const new_client = { first_name: 'Olena', last_name: 'Bila', phone: uniquePhone() };
    const { status, body } = await book({ client_id: undefined, new_client });
    expect(status).toBe(201);
    expect(body.client).toMatchObject({ ...new_client, id: body.client_id });
  });

  it('is the one who has the phone, with their stored name', async () => {
    const { book, business } = await booking();
    const phone = uniquePhone();
    const known = await make.client(business.id, { first_name: 'Olena', phone });
    const { body } = await book({ client_id: undefined, new_client: { first_name: 'X', phone } });
    expect(body.client).toMatchObject({ id: known.id, first_name: 'Olena' });
  });

  it('may have only a first name', async () => {
    const { book, client } = await booking();
    const { status, body } = await book({ client_id: undefined, new_client: { first_name: 'X' } });
    expect(status).toBe(201);
    expect(body.client).toMatchObject({ first_name: 'X', phone: null });
    expect(body.client_id).not.toBe(client.id);
  });

  it('is either known or new', async () => {
    const { book } = await booking();
    expect((await book({ client_id: undefined })).status).toBe(400);
    expect((await book({ new_client: { first_name: 'X' } })).status).toBe(400);
  });

  it('is not deleted and not of another business', async () => {
    const { book, business } = await booking();
    const deleted = await make.client(business.id, { deleted_at: new Date() });
    const foreign = await make.client((await make.business()).id);
    for (const { id } of [deleted, foreign]) {
      expect(answer(await book({ client_id: id }))).toEqual([422, 'CLIENT_NOT_AVAILABLE']);
    }
  });
});

describe('visits of an employee', () => {
  it('can be created for themselves, with a typed client', async () => {
    const { colleague, body, url, client, employee } = await booking();
    const address = `${url}/appointments`;
    const own = { ...body, employee_id: colleague.employee_id, client_id: undefined };
    const new_client = { first_name: 'Olena' };
    expect((await colleague.post(address, { ...own, new_client })).status).toBe(201);
    const byId = { ...own, client_id: client.id };
    expect((await colleague.post(address, byId)).status).toBe(403);
    const others = { ...own, new_client, employee_id: employee.id };
    expect((await colleague.post(address, others)).status).toBe(403);
    expect((await (await person()).post(address, body)).status).toBe(404);
  });

  it('are the only ones they see and change', async () => {
    const { colleague, visit, url, client, business, employee } = await booking();
    await api.db.manager.update(Client, client.id, { notes: 'VIP', phone: '+380501112233' });
    const own = await visit(inDays(1), { employee_id: colleague.employee_id });
    const other = await visit(inDays(1));
    for (const query of ['', `?employee_id=${employee.id}&employee_id=${colleague.employee_id}`]) {
      const { body } = await colleague.get(`${url}/appointments${query}`);
      expect(body.items.map(({ id }: StaffAppointment) => id)).toEqual([own.id]);
      expect(body.total).toBe(1);
    }
    const filtered = await colleague.get(`${url}/appointments?employee_id=${employee.id}`);
    expect(filtered.body.items).toEqual([]);

    const { body } = await colleague.get(`${url}/appointments/${own.id}`);
    expect(body.client).toEqual({
      id: client.id,
      first_name: 'Ira',
      last_name: null,
      phone: '+380501112233',
      is_deleted: false,
    });
    const address = `${url}/appointments/${other.id}`;
    expect((await colleague.get(address)).status).toBe(404);
    expect((await colleague.patch(address, { comment: 'x' })).status).toBe(404);
    const cancelled = await colleague.patch(`${address}/status`, { status: 'CANCELLED' });
    expect(cancelled.status).toBe(404);
    expect(await api.db.manager.findOneByOrFail(Appointment, { id: other.id })).toMatchObject({
      status: 'SCHEDULED',
      comment: null,
      business_id: business.id,
    });

    const mine = `${url}/appointments/${own.id}`;
    const given = await colleague.patch(mine, { employee_id: employee.id });
    expect(given.status).toBe(403);
    const stranger = await make.client(business.id);
    expect((await colleague.patch(mine, { client_id: stranger.id })).status).toBe(403);
    // A form sends every field, also the ones that stay.
    const same = { client_id: client.id, employee_id: colleague.employee_id, comment: 'Hi' };
    expect((await colleague.patch(mine, same)).body).toMatchObject(same);
  });
});

describe('the list of visits', () => {
  async function listing() {
    const base = await booking();
    const list = async (query = '') => {
      const response = await base.manager.get(`${base.url}/appointments${query}`);
      expect(response.status).toBe(200);
      return response.body as { items: StaffAppointment[]; total: number };
    };
    const ids = async (query = '') => (await list(query)).items.map(({ id }) => id);
    return { ...base, list, ids };
  }

  it('starts with the latest and includes inactive and deleted employees', async () => {
    const { ids, visit, business } = await listing();
    const inactive = await make.employee(business.id, { is_active: false });
    const deleted = await make.employee(business.id, { is_active: false, deleted_at: new Date() });
    const first = await visit(inDays(-2), { employee_id: inactive.id });
    const third = await visit(inDays(3), { status: 'CANCELLED' });
    const second = await visit(inDays(1), { employee_id: deleted.id });
    expect(await ids()).toEqual([third.id, second.id, first.id]);
    expect(await ids('?sort=date-asc')).toEqual([first.id, second.id, third.id]);
  });

  it('combines the filters', async () => {
    const { ids, visit, colleague, employee, business, client } = await listing();
    const third = await make.employee(business.id);
    const procedure = await make.procedure(business.id);
    const other = await make.client(business.id);
    const a = await visit(inDays(1));
    const b = await visit(inDays(2), { employee_id: colleague.employee_id });
    const c = await visit(inDays(3), { status: 'CANCELLED', client_id: other.id });
    const d = await visit(inDays(4), { employee_id: third.id, procedure_id: procedure.id });
    const two = `employee_id=${employee.id}&employee_id=${colleague.employee_id}`;
    expect(await ids(`?${two}&status=SCHEDULED`)).toEqual([b.id, a.id]);
    expect(await ids(`?${two}`)).toEqual([c.id, b.id, a.id]);
    expect(await ids(`?procedure_id=${procedure.id}`)).toEqual([d.id]);
    expect(await ids(`?client_id=${other.id}`)).toEqual([c.id]);
    expect(await ids(`?client_id=${client.id}&employee_id=${third.id}`)).toEqual([d.id]);
  });

  it('includes the start of the period and excludes its end', async () => {
    const { ids, visit } = await listing();
    const [from, to] = ['2026-03-01T22:00:00.000Z', '2026-03-02T22:00:00.000Z'];
    const first = await visit(from);
    await visit(to);
    expect(await ids(`?from=${from}&to=${to}`)).toEqual([first.id]);
  });

  it('separates upcoming visits from all others', async () => {
    const { ids, visit } = await listing();
    const next = await visit(inDays(1));
    const started = await visit(inDays(-1));
    const cancelled = await visit(inDays(3), { status: 'CANCELLED' });
    expect(await ids('?scope=upcoming')).toEqual([next.id]);
    expect(await ids('?scope=past')).toEqual([cancelled.id, started.id]);
  });

  it('is sorted by client and price', async () => {
    const { ids, visit, business } = await listing();
    const visits: Appointment[] = [];
    for (const [i, [first_name, last_name]] of [
      ['Яна'],
      ['Анна', 'Коваль'],
      ['Ірина'],
      ['Анна'],
    ].entries()) {
      const client = await make.client(business.id, { first_name, last_name });
      visits.push(await visit(inDays(i + 1), { client_id: client.id, price: [3, 1, 4, 2][i] }));
    }
    const at = (...positions: number[]) => positions.map((position) => visits[position]!.id);
    expect(await ids('?sort=client-asc')).toEqual(at(3, 1, 2, 0));
    expect(await ids('?sort=client-desc')).toEqual(at(0, 2, 1, 3));
    expect(await ids('?sort=price-asc')).toEqual(at(1, 3, 0, 2));
    expect(await ids('?sort=price-desc')).toEqual(at(2, 0, 3, 1));
  });

  it('shows every visit once across pages', async () => {
    const { list, visit } = await listing();
    const made = [];
    for (let i = 0; i < 30; i++) made.push((await visit(inDays(i + 1))).id);
    const pages = [await list('?sort=price-asc'), await list('?sort=price-asc&page=2')];
    expect(pages.map(({ items, total }) => [items.length, total])).toEqual([
      [20, 30],
      [10, 30],
    ]);
    const found = pages.flatMap(({ items }) => items.map(({ id }) => id));
    expect(found.sort()).toEqual(made.sort());
  });

  it.each(['sort=name', 'status=DONE', 'scope=now', 'employee_id=1', 'from=today'])(
    'refuses %s',
    async (query) => {
      const { user, url } = await owner();
      expect((await user.get(`${url}/appointments?${query}`)).status).toBe(400);
    },
  );
});

describe('changing a visit', () => {
  async function booked(values: object = {}) {
    const base = await booking();
    const { body: visit } = await base.book(values);
    const change = (body: object) =>
      base.manager.patch(`${base.url}/appointments/${visit.id}`, body);
    return { ...base, booked: visit as StaffAppointment, change };
  }

  it('moves it and frees the old time', async () => {
    const { booked: visit, change, book } = await booked();
    const starts_at = later(visit.starts_at, 300);
    const moved = await change({ starts_at });
    expect(moved.body).toMatchObject({
      starts_at,
      ends_at: later(starts_at, 60),
      buffer_end_at: later(starts_at, 70),
      client_id: visit.client_id,
    });
    expect((await book()).status).toBe(201);
    // Its own time does not stand in the way.
    expect((await change({ starts_at: later(starts_at, 15) })).status).toBe(200);
  });

  it('keeps the time when the new one is taken', async () => {
    const { booked: visit, change, book, manager, url } = await booked();
    const starts_at = later(visit.starts_at, 300);
    await book({ starts_at });
    expect(answer(await change({ starts_at: later(starts_at, 30) }))).toEqual([
      409,
      'OVERLAP_CONFLICT',
    ]);
    const { body } = await manager.get(`${url}/appointments/${visit.id}`);
    expect(body.starts_at).toBe(visit.starts_at);
  });

  it.each<AppointmentStatus>(['COMPLETED', 'CANCELLED', 'NO_SHOW'])(
    'is refused for a %s visit',
    async (status) => {
      const { booked: visit, change } = await booked();
      await api.db.manager.update(Appointment, visit.id, { status });
      expect(answer(await change({ comment: 'x' }))).toEqual([409, 'APPOINTMENT_FINISHED']);
    },
  );

  it('changes only the given fields and clears the comment', async () => {
    const { booked: visit, change } = await booked({ comment: 'Allergy' });
    expect((await change({ comment: null })).body).toEqual({ ...visit, comment: null });
    expect((await change({ price: 1 })).status).toBe(400);
  });

  it('takes the new price only with another procedure or employee', async () => {
    const {
      booked: visit,
      change,
      business,
      procedure,
      employee,
      colleague,
      assign,
    } = await booked();
    await api.db.manager.update(Procedure, procedure.id, { price: 99000, duration_min: 90 });
    const starts_at = later(visit.starts_at, 1440);
    const { procedure_id, employee_id, client_id } = visit;
    // A form sends all fields.
    const moved = await change({ starts_at, procedure_id, employee_id, client_id });
    expect(moved.body).toMatchObject({ price: 80000, duration_min: 60 });

    const other = await make.procedure(business.id, {
      price: 50000,
      duration_min: 30,
      buffer_after_min: 0,
    });
    expect(answer(await change({ procedure_id: other.id }))).toEqual([
      422,
      'PROCEDURE_NOT_PERFORMED',
    ]);
    await assign(employee.id, other.id);
    expect((await change({ procedure_id: other.id })).body).toMatchObject({
      price: 50000,
      starts_at,
      ends_at: later(starts_at, 30),
      buffer_end_at: later(starts_at, 30),
    });
    const given = await change({ procedure_id, employee_id: colleague.employee_id });
    expect(given.body).toMatchObject({ price: 99000, duration_min: 90 });
  });

  it('works after the procedure was deleted, but not with a deleted employee or client', async () => {
    const { booked: visit, change, procedure, employee, client } = await booked();
    const { manager } = api.db;
    await manager.update(Procedure, procedure.id, { status: 'INACTIVE', deleted_at: new Date() });
    const starts_at = later(visit.starts_at, 60);
    expect((await change({ starts_at, comment: 'x' })).body).toMatchObject({ starts_at });

    await manager.update(Client, client.id, { deleted_at: new Date() });
    expect(answer(await change({ starts_at: visit.starts_at }))).toEqual([
      422,
      'CLIENT_NOT_AVAILABLE',
    ]);
    await manager.update(Employee, employee.id, { is_active: false });
    expect(answer(await change({ starts_at: visit.starts_at }))).toEqual([
      422,
      'EMPLOYEE_NOT_AVAILABLE',
    ]);
    expect((await change({ starts_at, comment: 'y' })).body.comment).toBe('y');
  });

  it('can choose another or a new client', async () => {
    const { change, business } = await booked();
    const phone = uniquePhone();
    const known = await make.client(business.id, { first_name: 'Olena', phone });
    expect((await change({ client_id: known.id })).body.client.first_name).toBe('Olena');
    const added = await change({ new_client: { first_name: 'Yana' } });
    expect(added.body.client).toMatchObject({ first_name: 'Yana', phone: null });
    const byPhone = await change({ new_client: { first_name: 'X', phone } });
    expect(byPhone.body.client_id).toBe(known.id);
    const both = { client_id: known.id, new_client: { first_name: 'X' } };
    expect((await change(both)).status).toBe(400);
  });

  it('plans the reminders again after a new time or client, and only then', async () => {
    const { book, remind, client, business, manager, url } = await booking();
    await remind();
    await api.db.manager.update(Client, client.id, { phone: uniquePhone() });
    const { body: visit } = await book();
    const address = `${url}/appointments/${visit.id}`;
    const rows = () =>
      api.db.manager.find(Notification, {
        where: { appointment_id: visit.id },
        order: { created_at: 'ASC', id: 'ASC' },
      });
    const before = await rows();
    await manager.patch(address, { comment: 'x', starts_at: visit.starts_at });
    expect(await rows()).toEqual(before);

    const starts_at = later(visit.starts_at, 1440);
    await manager.patch(address, { starts_at });
    expect(await pending(visit.id)).toEqual([visit.starts_at]);
    expect((await rows()).map(({ status }) => status).sort()).toEqual(['CANCELLED', 'PENDING']);

    const phone = uniquePhone();
    const other = await make.client(business.id, { phone });
    await manager.patch(address, { client_id: other.id });
    const planned = (await rows()).filter(({ status }) => status === 'PENDING');
    expect(planned.map((row) => row.recipient_contact)).toEqual([phone]);

    await manager.patch(`${address}/status`, { status: 'CANCELLED' });
    expect(await pending(visit.id)).toEqual([]);
  });
});

describe('the status of a visit', () => {
  it('becomes final once the visit has started', async () => {
    const { visit, manager, url, procedure } = await booking();
    const started = await visit(inDays(-1 / 24));
    await api.db.manager.update(Procedure, procedure.id, { price: 1 });
    const address = `${url}/appointments/${started.id}/status`;
    const done = await manager.patch(address, { status: 'COMPLETED' });
    expect(done.status).toBe(200);
    expect(done.body).toMatchObject({ status: 'COMPLETED', price: 80000 });
    const again = await manager.patch(address, { status: 'CANCELLED' });
    expect(answer(again)).toEqual([409, 'ILLEGAL_STATUS_TRANSITION']);
  });

  it('cannot be a no-show or completed before the start', async () => {
    const { visit, manager, url } = await booking();
    const { id } = await visit(inDays(1));
    for (const status of ['NO_SHOW', 'COMPLETED']) {
      const response = await manager.patch(`${url}/appointments/${id}/status`, { status });
      expect(answer(response)).toEqual([409, 'ILLEGAL_STATUS_TRANSITION']);
    }
    const back = await manager.patch(`${url}/appointments/${id}/status`, { status: 'SCHEDULED' });
    expect([400, 409]).toContain(back.status);
  });

  it('cancelled frees the time and stays in the list; nothing deletes a visit', async () => {
    const { book, manager, url } = await booking();
    const { body: visit } = await book();
    const address = `${url}/appointments/${visit.id}`;
    const cancelled = await manager.patch(`${address}/status`, { status: 'CANCELLED' });
    expect(cancelled.body.status).toBe('CANCELLED');
    expect((await book()).status).toBe(201);
    const { body } = await manager.get(`${url}/appointments?status=CANCELLED`);
    expect(body.items).toMatchObject([{ id: visit.id }]);
    expect((await manager.delete(address)).status).toBe(404);
    expect((await manager.get(address)).status).toBe(200);
  });

  it('can be set by the employee who performs the visit', async () => {
    const { visit, colleague, url } = await booking();
    const own = await visit(inDays(-1), { employee_id: colleague.employee_id });
    const address = `${url}/appointments/${own.id}/status`;
    expect((await colleague.patch(address, { status: 'NO_SHOW' })).body.status).toBe('NO_SHOW');
  });
});

describe('busy times', () => {
  it('include the pause and nothing about the client', async () => {
    const { visit, manager, url, employee } = await booking();
    const { id } = await visit('2026-03-02T10:00:00Z');
    await visit('2026-03-02T13:00:00Z', { status: 'CANCELLED' });
    await visit('2026-03-03T10:00:00Z');
    const { body } = await manager.get(
      `${url}/employees/${employee.id}/busy-times?date=2026-03-02`,
    );
    expect(body).toEqual([
      {
        appointment_id: id,
        starts_at: '2026-03-02T10:00:00.000Z',
        buffer_end_at: '2026-03-02T11:10:00.000Z',
      },
    ]);
  });

  it('are found on both dates of a visit across midnight in the business', async () => {
    const { visit, manager, url, employee } = await booking();
    // 23:30 in Kyiv, until 00:40.
    const { id } = await visit('2026-03-02T21:30:00Z');
    const on = async (date: string) =>
      (await manager.get(`${url}/employees/${employee.id}/busy-times?date=${date}`)).body.map(
        (busy: { appointment_id: string }) => busy.appointment_id,
      );
    expect(await on('2026-03-01')).toEqual([]);
    expect(await on('2026-03-02')).toEqual([id]);
    expect(await on('2026-03-03')).toEqual([id]);
    expect(await on('2026-03-04')).toEqual([]);
  });

  it('are private to the employee, owners and managers', async () => {
    const { colleague, manager, url, employee } = await booking();
    const address = (id: string) => `${url}/employees/${id}/busy-times?date=2026-03-02`;
    expect((await colleague.get(address(employee.id))).status).toBe(403);
    expect((await colleague.get(address(colleague.employee_id))).status).toBe(200);
    const foreign = await make.employee((await make.business()).id);
    expect((await manager.get(address(foreign.id))).status).toBe(404);
    expect((await manager.get(`${url}/employees/${employee.id}/busy-times`)).status).toBe(400);
  });
});

describe('the calendar', () => {
  async function calendar(values: object = {}) {
    const base = await booking();
    if (Object.keys(values).length) {
      await api.db.manager.update(Business, base.business.id, values);
    }
    const load = async (
      query: string,
      by: { get: (url: string) => Promise<unknown> } = base.manager,
    ) => {
      const response = (await by.get(`${base.url}/appointments/calendar?${query}`)) as {
        status: number;
        body: StaffAppointment[];
      };
      expect(response.status).toBe(200);
      return response.body;
    };
    /** Ids of the visits on these dates. */
    const on = async (from: string, to = from) =>
      (await load(`from=${from}&to=${to}`)).map(({ id }) => id);
    return { ...base, load, on };
  }

  it('returns the visits of one employee in seven dates, by start', async () => {
    const { visit, load, employee, colleague } = await calendar();
    const noShow = await visit('2026-03-08T10:00:00Z', { status: 'NO_SHOW' });
    const scheduled = await visit('2026-03-02T10:00:00Z');
    const completed = await visit('2026-03-04T10:00:00Z', { status: 'COMPLETED' });
    await visit('2026-03-03T10:00:00Z', { status: 'CANCELLED' });
    await visit('2026-03-03T10:00:00Z', { employee_id: colleague.employee_id });
    await visit('2026-03-09T10:00:00Z');
    const week = 'from=2026-03-02&to=2026-03-08';
    const visits = await load(`${week}&employee_id=${employee.id}`);
    expect(visits.map(({ id }) => id)).toEqual([scheduled.id, completed.id, noShow.id]);
    expect(visits.map((one) => StaffAppointmentSchema.parse(one))).toEqual(visits);
    expect(await load(week)).toHaveLength(4);
  });

  it('includes a visit across midnight on both dates', async () => {
    const { visit, on } = await calendar();
    // 23:30 to 00:30 in Kyiv, with a pause until 00:40.
    const { id } = await visit('2026-03-02T21:30:00Z');
    expect(await on('2026-03-01')).toEqual([]);
    expect(await on('2026-03-02')).toEqual([id]);
    expect(await on('2026-03-03')).toEqual([id]);
    expect(await on('2026-03-04')).toEqual([]);
  });

  it('excludes what only touches the boundary', async () => {
    const { visit, on } = await calendar();
    // With its pause it ends at 00:00 of 2 March in Kyiv, and the other one starts at 00:00 of 3 March.
    await visit('2026-03-01T20:50:00Z');
    await visit('2026-03-02T22:00:00Z');
    expect(await on('2026-03-02')).toEqual([]);
  });

  it('includes the longest visit with the longest pause on every date it touches', async () => {
    const { visit, on } = await calendar();
    // 12:00 of 2 March to 12:00 of 4 March in Kyiv.
    const { id } = await visit('2026-03-02T10:00:00Z', {
      duration_min: 1440,
      buffer_after_min: 1440,
      ends_at: new Date('2026-03-03T10:00:00Z'),
      buffer_end_at: new Date('2026-03-04T10:00:00Z'),
    });
    expect(await on('2026-03-01')).toEqual([]);
    for (const date of ['2026-03-02', '2026-03-03', '2026-03-04']) {
      expect(await on(date)).toEqual([id]);
    }
    expect(await on('2026-03-05')).toEqual([]);
  });

  it.each([
    // Kyiv is at +2 in winter and at +3 in summer.
    ['forward', '2026-03-27', '2026-03-31', '2026-03-26T22:00:00Z', '2026-03-31T20:45:00Z'],
    ['back', '2026-10-23', '2026-10-27', '2026-10-22T21:00:00Z', '2026-10-27T21:45:00Z'],
  ])('keeps the first and last dates whole when clocks go %s', async (_, from, to, first, last) => {
    const { visit, on } = await calendar();
    const beginning = await visit(first);
    const end = await visit(last);
    expect(await on(from, to)).toEqual([beginning.id, end.id]);
    expect(await on(from)).toEqual([beginning.id]);
    expect(await on(to)).toEqual([end.id]);
  });

  it('uses the time zone of the business', async () => {
    const { visit, on } = await calendar({ timezone: 'America/New_York' });
    // 22:00 of 2 March in New York.
    const { id } = await visit('2026-03-03T03:00:00Z');
    expect(await on('2026-03-02')).toEqual([id]);
    expect(await on('2026-03-03')).toEqual([]);
  });

  it('has no pages', async () => {
    const { on, business, employee, procedure, client } = await calendar();
    const start = Date.parse('2026-03-01T22:00:00Z');
    const rows = Array.from({ length: 300 }, (_, i) => {
      const at = (minutes: number) => new Date(start + (i * 30 + minutes) * 60_000);
      return {
        business_id: business.id,
        employee_id: employee.id,
        procedure_id: procedure.id,
        client_id: client.id,
        starts_at: at(0),
        ends_at: at(20),
        buffer_end_at: at(20),
        duration_min: 20,
        buffer_after_min: 0,
        price: 0,
        currency: 'UAH' as const,
        source: 'MANUAL' as const,
        created_by: business.owner_id,
      };
    });
    await api.db.manager.insert(Appointment, rows);
    expect(await on('2026-03-02', '2026-03-08')).toHaveLength(300);
  });

  it('contains nothing of another business', async () => {
    const { visit, on, load } = await calendar();
    const other = await calendar();
    const own = await visit('2026-03-02T10:00:00Z');
    await other.visit('2026-03-02T10:00:00Z');
    expect(await on('2026-03-02')).toEqual([own.id]);
    const query = `from=2026-03-02&to=2026-03-02&employee_id=${other.employee.id}`;
    expect(await load(query)).toEqual([]);
  });

  it('shows an employee only their own visits', async () => {
    const { visit, load, employee, colleague } = await calendar();
    await visit('2026-03-02T10:00:00Z');
    const own = await visit('2026-03-02T10:00:00Z', { employee_id: colleague.employee_id });
    const date = 'from=2026-03-02&to=2026-03-02';
    const found = await load(date, colleague);
    expect(found.map(({ id }) => id)).toEqual([own.id]);
    expect(await load(`${date}&employee_id=${employee.id}`, colleague)).toEqual([]);
  });

  it.each([
    '',
    'from=2026-03-02',
    'from=2026-03-03&to=2026-03-02',
    'from=2026-03-02&to=2026-03-09',
    'from=2026-02-31&to=2026-03-02',
    'from=9999-12-31&to=9999-12-31',
    'from=2026-03-02&to=2026-03-02&employee_id=x',
  ])('refuses the period "%s"', async (query) => {
    const { manager, url } = await calendar();
    expect((await manager.get(`${url}/appointments/calendar?${query}`)).status).toBe(400);
  });
});
