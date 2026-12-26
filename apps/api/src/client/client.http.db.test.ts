import { ClientDetailsSchema, ClientListItemSchema, ClientSchema } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Appointment, Client, Notification, User } from '../database/entities';
import { uniquePhone, uniqueSlug } from '../test/database';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';
import { inDays, salons } from '../test/salon';
import { DELETED_CLIENT_NAME } from './client.service';

let api: Api;
const make = factories(() => api.db);
const { owner, person } = people(() => api);
const salon = salons(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const stored = (id: string) => api.db.manager.findOneBy(Client, { id });
const uniqueEmail = () => `${uniqueSlug('client')}@example.com`;

describe('creating', () => {
  it('adds a client', async () => {
    const { manager, url, business } = await salon();
    const body = { first_name: ' Ira ', phone: uniquePhone() };
    const response = await manager.post(`${url}/clients`, body);
    expect(response.status).toBe(201);
    expect(ClientSchema.strict().parse(response.body)).toMatchObject({
      business_id: business.id,
      first_name: 'Ira',
      last_name: null,
      phone: body.phone,
      user_id: null,
    });
  });

  it('needs only a first name', async () => {
    const { manager, url } = await salon();
    expect((await manager.post(`${url}/clients`, { first_name: 'Ira' })).status).toBe(201);
    expect((await manager.post(`${url}/clients`, { last_name: 'Bila' })).status).toBe(400);
    expect((await manager.post(`${url}/clients`, { first_name: '  ' })).status).toBe(400);
  });

  it('names the client who has the phone or email', async () => {
    const { manager, url, business } = await salon();
    const [phone, email] = [uniquePhone(), uniqueEmail()];
    const known = await make.client(business.id, { phone, email });
    const byPhone = await manager.post(`${url}/clients`, { first_name: 'Ira', phone });
    expect(answer(byPhone)).toEqual([409, 'CLIENT_PHONE_TAKEN']);
    expect(byPhone.body.client_id).toBe(known.id);
    const byEmail = await manager.post(`${url}/clients`, {
      first_name: 'Ira',
      email: email.toUpperCase(),
    });
    expect(answer(byEmail)).toEqual([409, 'CLIENT_EMAIL_TAKEN']);
    expect(byEmail.body.client_id).toBe(known.id);
  });

  it('allows a phone that another business knows', async () => {
    const { manager, url } = await salon();
    const phone = uniquePhone();
    await make.client((await make.business()).id, { phone });
    const response = await manager.post(`${url}/clients`, { first_name: 'Ira', phone });
    expect(response.status).toBe(201);
  });

  it('is only for owners and managers', async () => {
    const { colleague, url } = await salon();
    const body = { first_name: 'Ira' };
    expect((await colleague.post(`${url}/clients`, body)).status).toBe(403);
    expect((await (await person()).post(`${url}/clients`, body)).status).toBe(404);
  });
});

describe('the list', () => {
  const names = (body: { items: { first_name: string; last_name: string | null }[] }) =>
    body.items.map((item) => [item.first_name, item.last_name].filter(Boolean).join(' '));

  it('shows the latest visit that is not cancelled', async () => {
    const { manager, url, visit, client, business } = await salon();
    await visit(inDays(-7), { status: 'COMPLETED' });
    const next = await visit(inDays(7));
    await visit(inDays(30), { status: 'CANCELLED' });
    const other = await make.client(business.id, { first_name: 'Yana', notes: 'VIP' });
    const { status, body } = await manager.get(`${url}/clients`);
    expect(status).toBe(200);
    expect(body.total).toBe(2);
    const [first, second] = body.items.map((item: object) =>
      ClientListItemSchema.strict().parse(item),
    );
    expect(first).toMatchObject({
      id: client.id,
      last_visit: { starts_at: next.starts_at.toISOString(), ends_at: next.ends_at.toISOString() },
    });
    expect(second).toMatchObject({ id: other.id, last_visit: null });
  });

  it('is ordered by name as people expect, in pages', async () => {
    const { user, url, business } = await owner();
    for (const [first_name, last_name] of [
      ['Яна'],
      ['анна', 'Коваль'],
      ['Ірина'],
      ['Анна', 'Бойко'],
      ['Анна'],
      ['Євгенія'],
    ]) {
      await make.client(business.id, { first_name, last_name });
    }
    const first = await user.get(`${url}/clients?page_size=4`);
    const second = await user.get(`${url}/clients?page_size=4&page=2`);
    expect(first.body).toMatchObject({ total: 6, page: 1, page_size: 4 });
    expect([...names(first.body), ...names(second.body)]).toEqual([
      'Анна',
      'Анна Бойко',
      'анна Коваль',
      'Євгенія',
      'Ірина',
      'Яна',
    ]);
  });

  it('finds a part of the name, phone or email', async () => {
    const { user, url, business } = await owner();
    await make.client(business.id, {
      first_name: 'Анна',
      last_name: 'Коваль',
      phone: '+380501234567',
      email: 'Hanna@example.com',
    });
    await make.client(business.id, { first_name: '100% Ira', phone: '+380670000000' });
    const search = async (text: string) => {
      const response = await user.get(`${url}/clients?search=${encodeURIComponent(text)}`);
      expect(response.status).toBe(200);
      return names(response.body);
    };
    for (const text of ['ков', 'Анна Коваль', '(050) 123 45', '+38 050-123', 'HANNA@']) {
      expect(await search(text), text).toEqual(['Анна Коваль']);
    }
    expect(await search('%')).toEqual(['100% Ira']);
    for (const text of ['_', '\\', '12', 'nobody']) expect(await search(text), text).toEqual([]);
  });

  it('leaves out deleted clients', async () => {
    const { user, url, business } = await owner();
    await make.client(business.id, { first_name: DELETED_CLIENT_NAME, deleted_at: new Date() });
    expect((await user.get(`${url}/clients`)).body.items).toEqual([]);
    expect((await user.get(`${url}/clients?search=deleted`)).body.items).toEqual([]);
  });
});

describe('one client', () => {
  it('comes with the numbers of their visits', async () => {
    const { manager, url, visit, client } = await salon();
    await visit(inDays(1));
    await visit(inDays(-1), { status: 'COMPLETED' });
    await visit(inDays(-2), { status: 'COMPLETED' });
    await visit(inDays(3), { status: 'CANCELLED' });
    const address = `${url}/clients/${client.id}`;
    const { body } = await manager.get(address);
    expect(ClientDetailsSchema.strict().parse(body).visits).toEqual({
      upcoming: 1,
      completed: 2,
      cancelled: 1,
      no_show: 0,
      total: 4,
    });

    // Started, but nobody has set the result.
    await visit(inDays(-3));
    expect((await manager.get(address)).body.visits).toMatchObject({ upcoming: 1, total: 5 });
  });

  it('is not found through another business', async () => {
    const { client } = await salon();
    const other = await owner();
    for (const response of [
      await other.user.get(`${other.url}/clients/${client.id}`),
      await other.user.patch(`${other.url}/clients/${client.id}`, { first_name: 'X' }),
      await other.user.delete(`${other.url}/clients/${client.id}`),
    ]) {
      expect(answer(response)).toEqual([404, 'NOT_FOUND']);
    }
    expect((await stored(client.id))?.first_name).toBe('Ira');
  });
});

describe('editing', () => {
  it('saves only the given fields and clears the ones sent as null', async () => {
    const { manager, url, business } = await salon();
    const values = { last_name: 'Bila', phone: uniquePhone(), email: uniqueEmail(), notes: 'VIP' };
    const client = await make.client(business.id, values);
    const phone = uniquePhone();
    const address = `${url}/clients/${client.id}`;
    const changed = await manager.patch(address, { phone });
    expect(changed.status).toBe(200);
    expect(changed.body).toMatchObject({ ...values, phone });
    const cleared = await manager.patch(address, { email: null });
    expect(cleared.body).toMatchObject({ ...values, phone, email: null });
    expect((await manager.patch(address, { first_name: null })).status).toBe(400);
    expect((await manager.patch(address, {})).status).toBe(200);
  });

  it('refuses contacts of another client', async () => {
    const { manager, url, business, client } = await salon();
    const [phone, email] = [uniquePhone(), uniqueEmail()];
    const other = await make.client(business.id, { phone, email });
    const address = `${url}/clients/${client.id}`;
    const byPhone = await manager.patch(address, { phone, first_name: 'New' });
    expect(answer(byPhone)).toEqual([409, 'CLIENT_PHONE_TAKEN']);
    expect(byPhone.body.client_id).toBe(other.id);
    expect(answer(await manager.patch(address, { email }))).toEqual([409, 'CLIENT_EMAIL_TAKEN']);
    expect(await stored(client.id)).toMatchObject({ first_name: 'Ira', phone: null });
  });

  it('does not touch the account of the person', async () => {
    const { manager, url, business } = await salon();
    const user = await make.user();
    const client = await make.client(business.id, { user_id: user.id });
    await manager.patch(`${url}/clients/${client.id}`, { first_name: 'Hanna' });
    expect((await api.db.manager.findOneByOrFail(User, { id: user.id })).first_name).toBe('Anna');
  });

  it('sends the reminders of upcoming visits to the new phone', async () => {
    const { manager, url, business, client, colleague, procedure, remind } = await salon();
    await remind();
    const [old, phone] = [uniquePhone(), uniquePhone()];
    await api.db.manager.update(Client, client.id, { phone: old });
    const visit = await manager.post(`${url}/appointments`, {
      employee_id: colleague.employee_id,
      procedure_id: procedure.id,
      client_id: client.id,
      starts_at: inDays(3),
    });
    const pending = async () =>
      (
        await api.db.manager.findBy(Notification, {
          appointment_id: visit.body.id,
          status: 'PENDING',
        })
      ).map((row) => row.recipient_contact);
    expect(await pending()).toEqual([old]);
    const address = `/businesses/${business.id}/clients/${client.id}`;
    await manager.patch(address, { phone });
    expect(await pending()).toEqual([phone]);
    await manager.patch(address, { phone: null });
    expect(await pending()).toEqual([]);
  });
});

describe('deleting', () => {
  it('removes a client without visits', async () => {
    const { manager, url, client } = await salon();
    expect((await manager.delete(`${url}/clients/${client.id}`)).status).toBe(204);
    expect(await stored(client.id)).toBeNull();
  });

  it('erases the personal data of a client with visits and keeps the visits', async () => {
    const { manager, url, business, visit, remind } = await salon();
    await remind();
    const user = await make.user();
    const phone = uniquePhone();
    const client = await make.client(business.id, {
      last_name: 'Bila',
      phone,
      email: uniqueEmail(),
      notes: 'VIP',
      user_id: user.id,
    });
    const past = await visit(inDays(-1), { client_id: client.id, status: 'COMPLETED' });
    const row = () => api.db.manager.findOneBy(Appointment, { id: past.id });
    const before = await row();
    await api.db.manager.insert(Notification, {
      appointment_id: past.id,
      recipient_contact: phone,
      channel: 'SMS',
      template: 'appointment_reminder',
      payload: { client: 'Ira Bila' },
      planned_at: new Date(),
      locale: 'en',
      status: 'SENT',
    });

    const address = `${url}/clients/${client.id}`;
    expect((await manager.delete(address)).status).toBe(204);
    expect(await stored(client.id)).toMatchObject({
      first_name: DELETED_CLIENT_NAME,
      last_name: null,
      phone: null,
      email: null,
      notes: null,
      user_id: null,
      deleted_at: expect.any(Date),
    });
    expect(await row()).toEqual(before);
    expect(await api.db.manager.existsBy(User, { id: user.id })).toBe(true);
    // They contained the name and the phone.
    expect(await api.db.manager.countBy(Notification, { appointment_id: past.id })).toBe(0);

    expect((await manager.get(address)).status).toBe(404);
    expect((await manager.patch(address, { phone })).status).toBe(404);
    expect((await manager.delete(address)).status).toBe(404);

    // The contact is free again, for a record without the old visits.
    const again = await manager.post(`${url}/clients`, { first_name: 'Ira', phone });
    expect(again.status).toBe(201);
    expect((await manager.get(`${url}/clients/${again.body.id}`)).body.visits.total).toBe(0);
    const { body } = await manager.get(`${url}/appointments/${past.id}`);
    expect(body.client).toMatchObject({ id: client.id, is_deleted: true, phone: null });
  });

  it('is refused while the client has upcoming visits', async () => {
    const { manager, url, client, visit } = await salon();
    const tomorrow = await visit(inDays(1));
    await visit(inDays(-1));
    await visit(inDays(2), { status: 'CANCELLED' });
    const response = await manager.delete(`${url}/clients/${client.id}`);
    expect(answer(response)).toEqual([409, 'APPOINTMENTS_IN_THE_WAY']);
    expect(response.body.appointments).toMatchObject([
      { id: tomorrow.id, starts_at: tomorrow.starts_at.toISOString() },
    ]);
    expect(await stored(client.id)).toMatchObject({ first_name: 'Ira', deleted_at: null });
  });

  it('never leaves a visit without its client when both happen at once', async () => {
    const { manager, url, business, colleague, procedure } = await salon();
    for (let round = 0; round < 20; round++) {
      const client = await make.client(business.id);
      const [removed, booked] = await Promise.all([
        manager.delete(`${url}/clients/${client.id}`),
        manager.post(`${url}/appointments`, {
          employee_id: colleague.employee_id,
          procedure_id: procedure.id,
          client_id: client.id,
          starts_at: inDays(round + 1),
        }),
      ]);
      const outcome = [...answer(removed), ...answer(booked)];
      expect([
        [204, undefined, 422, 'CLIENT_NOT_AVAILABLE'],
        [409, 'APPOINTMENTS_IN_THE_WAY', 201, undefined],
      ]).toContainEqual(outcome);
    }
  });
});
