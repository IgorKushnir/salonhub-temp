import { BusinessSchema, defaultWorkingWeek, OwnedBusinessDetailsSchema } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Appointment,
  Business,
  BusinessLocation,
  BusinessWorkingHour,
  Category,
  City,
  District,
  Employee,
  EmployeeInvite,
  Favorite,
  Media,
  ModerationEvent,
  Notification,
  ReminderSettings,
} from '../database/entities';
import { FavoriteService } from '../favorite/favorite.service';
import { expectSqlState, uniqueSlug } from '../test/database';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';
import { BusinessService } from './business.service';

let api: Api;
const make = factories(() => api.db);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const KYIV = { lng: 30.5234, lat: 50.4501 };
const DAY = 86_400_000;
const inDays = (days: number) => new Date(Date.now() + days * DAY).toISOString();

const { person, input, owner, staff } = people(() => api);
const find = (id: string) => api.db.manager.findOneBy(Business, { id });

describe('POST /businesses', () => {
  it('creates a draft of the signed-in user', async () => {
    const { user, business } = await owner();
    expect(business).toMatchObject({ owner_id: user.id, status: 'DRAFT', type: 'SALON' });
    expect(Object.keys(business).sort()).toEqual(Object.keys(BusinessSchema.shape).sort());
    const employees = await api.db.manager.findBy(Employee, { business_id: business.id });
    expect(employees).toMatchObject([{ user_id: user.id, role: 'OWNER', bookable: false }]);
  });

  it('needs a valid access token', async () => {
    const response = await api.send('post', '/businesses', { body: await input() });
    expect(response.status).toBe(401);
  });

  it('gives a slug to one of two simultaneous requests', async () => {
    const [a, b] = await Promise.all([person(), person()]);
    const body = await input();
    const responses = await Promise.all([a.post('/businesses', body), b.post('/businesses', body)]);
    expect(responses.map(answer).sort()).toEqual([
      [201, undefined],
      [409, 'SLUG_TAKEN'],
    ]);
    expect(await api.db.manager.countBy(Business, { slug: body.slug })).toBe(1);
    // The refused request leaves no employee behind either.
    const ids = [a.id, b.id];
    const employees = await Promise.all(
      ids.map((user_id) => api.db.manager.countBy(Employee, { user_id })),
    );
    expect(employees.sort()).toEqual([0, 1]);
  });

  it('refuses a missing or inactive category', async () => {
    const user = await person();
    const category = await make.category();
    await api.db.manager.update(Category, category.id, { is_active: false });
    for (const category_id of [category.id, user.id]) {
      const response = await user.post('/businesses', await input({ category_id }));
      expect(answer(response)).toEqual([422, 'CATEGORY_NOT_AVAILABLE']);
    }
  });

  it.each([
    ['owner_id', { owner_id: '3f2b8c1e-5d47-4a9b-8c6d-1e2f3a4b5c6d' }],
    ['slug', { slug: 'Nails By Anna!' }],
  ])('rejects %s', async (_, values) => {
    const response = await (await person()).post('/businesses', await input(values));
    expect(answer(response)).toEqual([400, 'VALIDATION_FAILED']);
  });
});

describe('GET /businesses/mine', () => {
  it('lists own businesses in every status, newest first', async () => {
    const { user, business } = await owner();
    const published = (await user.post('/businesses', await input())).body as Business;
    await api.db.manager.update(Business, published.id, { status: 'PUBLISHED' });
    await make.business({ status: 'PUBLISHED' });
    await make.business({ owner_id: user.id, status: 'HIDDEN', deleted_at: new Date() });

    const response = await user.get('/businesses/mine');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ total: 2, page: 1, page_size: 20 });
    expect(response.body.items.map((item: Business) => item.id)).toEqual([
      published.id,
      business.id,
    ]);
    const second = await user.get('/businesses/mine?page=2&page_size=1');
    expect(second.body).toMatchObject({ total: 2, items: [{ id: business.id }] });
    const drafts = await user.get('/businesses/mine?status=DRAFT');
    expect(drafts.body.items).toMatchObject([{ id: business.id }]);
  });

  it('does not list a business the user only works in', async () => {
    const { business } = await owner();
    const manager = await staff(business.id, 'MANAGER');
    expect((await manager.get('/businesses/mine')).body.items).toEqual([]);
  });

  it('needs a valid access token', async () => {
    expect((await api.send('get', '/businesses/mine')).status).toBe(401);
  });
});

describe('GET /businesses/working', () => {
  it('lists businesses of others with the role, without deleted and left ones', async () => {
    const user = await person();
    const work = async (values: object, record: object = {}) => {
      const business = await make.business(values);
      await make.employee(business.id, { user_id: user.id, ...record });
      return business;
    };
    const second = await work({ name: 'Zefir' });
    const first = await work({ name: 'Anna' }, { role: 'MANAGER' });
    await work({}, { is_active: false });
    await work({}, { is_active: false, deleted_at: new Date() });
    await work({ status: 'HIDDEN', deleted_at: new Date() });
    await user.post('/businesses', await input());

    const response = await user.get('/businesses/working');
    expect(response.status).toBe(200);
    const view = ({ id, name, type, category_id, status }: Business) => ({
      id,
      name,
      type,
      category_id,
      status,
    });
    expect(response.body).toEqual([
      { ...view(first), role: 'MANAGER' },
      { ...view(second), role: 'EMPLOYEE' },
    ]);
    expect((await api.send('get', '/businesses/working')).status).toBe(401);
  });
});

describe('GET /businesses/:id', () => {
  it('returns a draft with its location and hours to all staff', async () => {
    const { user, business, url } = await owner();
    const response = await user.get(url);
    expect(response.body).toEqual({
      ...business,
      my_role: 'OWNER',
      has_unapproved_changes: false,
      location: null,
      working_hours: [],
      submitted_at: null,
      missing_for_review: ['location', 'working_hours', 'active_procedure'],
      latest_decision: null,
    });

    const city = await make.city();
    await user.put(`${url}/location`, { address: 'Main 1', city_id: city.id, geo: KYIV });
    await user.put(`${url}/working-hours`, { days: defaultWorkingWeek() });
    for (const role of ['MANAGER', 'EMPLOYEE'] as const) {
      const { body } = await (await staff(business.id, role)).get(url);
      expect(OwnedBusinessDetailsSchema.parse(body)).toEqual(body);
      expect(body.my_role).toBe(role);
      expect(body.location).toMatchObject({ address: 'Main 1', geo: KYIV });
      expect(body.working_hours).toHaveLength(7);
    }
  });

  it('hides the business from strangers', async () => {
    const { url } = await owner();
    const stranger = await person();
    expect(answer(await stranger.get(url))).toEqual([404, 'NOT_FOUND']);
    expect((await stranger.patch(url, { name: 'Mine' })).status).toBe(404);
    expect((await stranger.get(`/businesses/${stranger.id}`)).status).toBe(404);
    expect(answer(await stranger.get('/businesses/nonsense'))).toEqual([400, 'VALIDATION_FAILED']);
    expect((await api.send('get', url)).status).toBe(401);
  });
});

describe('PATCH /businesses/:id', () => {
  it('saves only the given fields', async () => {
    const { user, business, url } = await owner({ description: 'Text' });
    const renamed = await user.patch(url, { name: 'New name' });
    expect(renamed.status).toBe(200);
    expect(renamed.body).toEqual({
      ...business,
      name: 'New name',
      updated_at: expect.any(String) as string,
    });
    expect((await user.patch(url, { description: null })).body.description).toBeNull();
    expect((await user.patch(url, {})).status).toBe(200);
  });

  it('is open to managers and closed to employees', async () => {
    const { business, url } = await owner();
    const [manager, employee] = await Promise.all([
      staff(business.id, 'MANAGER'),
      staff(business.id, 'EMPLOYEE'),
    ]);
    expect((await manager.patch(url, { description: 'By manager' })).status).toBe(200);
    expect((await employee.patch(url, { description: 'By employee' })).status).toBe(403);
    const city_id = (await make.city()).id;
    const location = { address: 'Main 1', city_id, geo: KYIV };
    expect((await employee.put(`${url}/location`, location)).status).toBe(403);
    expect((await employee.put(`${url}/working-hours`, { days: [] })).status).toBe(403);
    expect((await manager.put(`${url}/location`, location)).status).toBe(200);
    expect((await find(business.id))?.description).toBe('By manager');
  });

  it('makes the owner of a new solo master bookable, and nobody else', async () => {
    const { user, business, url } = await owner();
    const others = await Promise.all([
      make.employee(business.id, { bookable: false }),
      make.employee(business.id, { bookable: true }),
    ]);
    const staffRows = () =>
      api.db.manager.find(Employee, {
        where: { business_id: business.id },
        order: { id: 'ASC' },
      });
    const before = await staffRows();
    expect((await user.patch(url, { type: 'MASTER' })).body.type).toBe('MASTER');
    expect(await staffRows()).toEqual(
      before.map((row) => (row.role === 'OWNER' ? { ...row, bookable: true } : row)),
    );
    expect(others).toHaveLength(2);

    expect((await user.patch(url, { type: 'SALON' })).body.type).toBe('SALON');
    const ownerRow = { business_id: business.id, role: 'OWNER' as const };
    expect((await api.db.manager.findOneBy(Employee, ownerRow))?.bookable).toBe(true);
    expect((await user.patch(url, { type: 'STUDIO' })).status).toBe(400);
  });

  it('changes nothing when the address is taken', async () => {
    const [{ user, business, url }, other] = await Promise.all([owner(), owner()]);
    const response = await user.patch(url, { type: 'MASTER', slug: other.business.slug });
    expect(answer(response)).toEqual([409, 'SLUG_TAKEN']);
    expect(await find(business.id)).toMatchObject({ type: 'SALON', slug: business.slug });
    const ownerRow = { business_id: business.id, role: 'OWNER' as const };
    expect((await api.db.manager.findOneBy(Employee, ownerRow))?.bookable).toBe(false);
    expect((await user.patch(url, { slug: business.slug })).status).toBe(200);
  });

  it('keeps an inactive category, but does not accept another one', async () => {
    const { user, business, url } = await owner();
    const other = await make.category();
    await api.db.manager.update(Category, [business.category_id, other.id], { is_active: false });
    const same = { name: 'New name', category_id: business.category_id };
    expect((await user.patch(url, same)).status).toBe(200);
    const response = await user.patch(url, { category_id: other.id });
    expect(answer(response)).toEqual([422, 'CATEGORY_NOT_AVAILABLE']);
  });

  it('rejects read-only fields', async () => {
    const { user, url } = await owner();
    for (const field of ['rating_avg', 'status', 'owner_id', 'currency', 'deleted_at']) {
      expect((await user.patch(url, { [field]: null })).status, field).toBe(400);
    }
  });
});

describe('PUT /businesses/:id/location', () => {
  const district = (city_id: string) =>
    api.db.manager.save(
      api.db.manager.create(District, {
        city_id,
        slug: uniqueSlug('district'),
        name: { en: 'District', ua: 'Район' },
      }),
    );

  it('creates the location, then replaces it as a whole', async () => {
    const { user, business, url } = await owner();
    const city = await make.city();
    const first = {
      address: 'Main 1',
      city_id: city.id,
      geo: KYIV,
      district_id: (await district(city.id)).id,
      directions_note: 'Second floor',
    };
    const created = await user.put(`${url}/location`, first);
    expect(created.status).toBe(200);
    expect(created.body).toMatchObject({ ...first, business_id: business.id, place_id: null });

    const second = { address: 'Main 2', city_id: city.id, geo: { lng: 24.03, lat: 49.84 } };
    const replaced = await user.put(`${url}/location`, second);
    expect(replaced.body).toEqual({
      ...second,
      id: created.body.id,
      business_id: business.id,
      district_id: null,
      directions_note: null,
      place_id: null,
    });
    const where = { business_id: business.id };
    expect(await api.db.manager.countBy(BusinessLocation, where)).toBe(1);
  });

  it('accepts two simultaneous first saves', async () => {
    const { user, business, url } = await owner();
    const city_id = (await make.city()).id;
    const save = (address: string) => user.put(`${url}/location`, { address, city_id, geo: KYIV });
    const responses = await Promise.all([save('Main 1'), save('Main 2')]);
    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    const where = { business_id: business.id };
    expect(await api.db.manager.countBy(BusinessLocation, where)).toBe(1);
  });

  it('refuses a foreign district and an unavailable city', async () => {
    const { user, url } = await owner();
    const [city, other] = await Promise.all([make.city(), make.city()]);
    const save = (values: object) =>
      user.put(`${url}/location`, { address: 'Main 1', city_id: city.id, geo: KYIV, ...values });
    await save({});
    const foreign = await save({ address: 'Main 2', district_id: (await district(other.id)).id });
    expect(answer(foreign)).toEqual([422, 'DISTRICT_NOT_IN_CITY']);

    await api.db.manager.update(City, [city.id, other.id], { is_active: false });
    for (const city_id of [other.id, user.id]) {
      expect(answer(await save({ city_id }))).toEqual([422, 'CITY_NOT_AVAILABLE']);
    }
    expect((await user.get(url)).body.location.address).toBe('Main 1');
    // The city the business already has stays valid.
    expect((await save({ address: 'Main 3' })).status).toBe(200);
  });

  it('rejects another business and a wrong point', async () => {
    const { user, url } = await owner();
    const location = { address: 'Main 1', city_id: user.id, geo: KYIV };
    for (const values of [{ business_id: user.id }, { geo: { lng: 30, lat: 120 } }]) {
      const response = await user.put(`${url}/location`, { ...location, ...values });
      expect(response.status).toBe(400);
    }
  });
});

describe('PUT /businesses/:id/working-hours', () => {
  const day = (weekday: number, opens_at = '09:00', closes_at = '18:00') => ({
    weekday,
    opens_at,
    closes_at,
  });

  it('replaces the week, ordered from Monday', async () => {
    const { user, url } = await owner();
    await user.put(`${url}/working-hours`, { days: defaultWorkingWeek() });
    const response = await user.put(`${url}/working-hours`, {
      days: [{ weekday: 7, is_closed: true }, day(3), day(1, '09:10')],
    });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject([
      { weekday: 1, opens_at: '09:10', closes_at: '18:00', is_closed: false },
      { weekday: 3 },
      { weekday: 7, opens_at: null, is_closed: true },
    ]);
    expect((await user.get(url)).body.working_hours).toEqual(response.body);
    expect((await user.put(`${url}/working-hours`, { days: [] })).body).toEqual([]);
  });

  it('keeps the previous week when one day is wrong', async () => {
    const { user, url } = await owner();
    const { body } = await user.put(`${url}/working-hours`, { days: [day(1)] });
    const wrong = await user.put(`${url}/working-hours`, {
      days: [day(2), day(3, '18:00', '09:00')],
    });
    expect(wrong.status).toBe(400);
    expect((await user.get(url)).body.working_hours).toEqual(body);
  });

  it('never mixes two simultaneous weeks', async () => {
    const { user, business, url } = await owner();
    const week = (opens_at: string) => ({
      days: [1, 2, 3, 4, 5].map((weekday) => day(weekday, opens_at)),
    });
    const responses = await Promise.all(
      ['08:00', '10:00'].map((time) => user.put(`${url}/working-hours`, week(time))),
    );
    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    const hours = await api.db.manager.findBy(BusinessWorkingHour, { business_id: business.id });
    expect(hours).toHaveLength(5);
    expect(new Set(hours.map((hour) => hour.opens_at)).size).toBe(1);
  });
});

describe('DELETE /businesses/:id', () => {
  const media = (owner_type: 'BUSINESS' | 'EMPLOYEE', owner_id: string) =>
    api.db.manager.insert(Media, {
      owner_type,
      owner_id,
      kind: owner_type === 'BUSINESS' ? 'LOGO' : 'AVATAR',
      storage_key: uniqueSlug('key'),
    });
  /** Adds everything an appointment needs to a business of the API. */
  const furnish = async (business: Business) => {
    const [employee, procedure, client] = await Promise.all([
      make.employee(business.id),
      make.procedure(business.id),
      make.client(business.id),
    ]);
    return { business, employee, procedure, client };
  };

  it('removes every trace of a business without history', async () => {
    const { user, business, url } = await owner();
    const other = (await user.post('/businesses', await input())).body as Business;
    const { employee } = await furnish(business);
    const city_id = (await make.city()).id;
    await user.put(`${url}/location`, { address: 'Main 1', city_id, geo: KYIV });
    await user.put(`${url}/working-hours`, { days: defaultWorkingWeek() });
    await Promise.all([media('BUSINESS', business.id), media('EMPLOYEE', employee.id)]);
    await media('BUSINESS', other.id);
    await api.db.manager.insert(Favorite, { user_id: user.id, business_id: business.id });
    const otherBefore = await find(other.id);

    expect((await user.delete(url)).status).toBe(204);

    const tables = (await api.db.query(
      `SELECT tablename FROM pg_tables
       WHERE schemaname = 'public' AND tablename NOT IN ('migrations', 'spatial_ref_sys')`,
    )) as { tablename: string }[];
    for (const { tablename } of tables) {
      const [found] = (await api.db.query(
        `SELECT count(*)::int AS count FROM "${tablename}" AS row
         WHERE row::text LIKE '%' || $1 || '%' OR row::text LIKE '%' || $2 || '%'`,
        [business.id, employee.id],
      )) as { count: number }[];
      expect(found?.count, tablename).toBe(0);
    }
    expect(await find(other.id)).toEqual(otherBefore);
    expect(await api.db.manager.countBy(Media, { owner_id: other.id })).toBe(1);
    expect((await user.delete('/users/me')).status).toBe(409);
    await user.delete(`/businesses/${other.id}`);
    expect((await user.delete('/users/me')).status).toBe(204);
  });

  it('is only for the owner', async () => {
    const { business, url } = await owner();
    const [manager, stranger] = await Promise.all([staff(business.id, 'MANAGER'), person()]);
    expect((await manager.delete(url)).status).toBe(403);
    expect((await stranger.delete(url)).status).toBe(404);
    expect((await find(business.id))?.deleted_at).toBeNull();
  });

  it('keeps the history and cancels what has not started', async () => {
    const { manager } = api.db;
    const { user, business, url } = await owner();
    await manager.update(Business, business.id, { status: 'PUBLISHED' });
    const salon = await furnish(business);
    await manager.insert(ReminderSettings, {
      business_id: business.id,
      channels: ['EMAIL'],
      copy_to_roles: [],
    });
    const past = await make.appointment(salon, inDays(-7), { status: 'COMPLETED' });
    const started = await make.appointment(salon, new Date(Date.now() - 3_600_000).toISOString());
    const future = await make.appointment(salon, inDays(1));
    const reminder = await manager.save(
      manager.create(Notification, {
        appointment_id: future.id,
        recipient_contact: 'client@example.com',
        locale: 'en',
        channel: 'EMAIL',
        template: 'appointment_reminder',
        payload: {},
        planned_at: new Date(),
      }),
    );
    const invite = await manager.save(
      manager.create(EmployeeInvite, {
        employee_id: salon.employee.id,
        email: 'olha@example.com',
        token_hash: uniqueSlug('hash'),
        expires_at: new Date(Date.now() + DAY),
      }),
    );
    const client = await make.user();
    await manager.insert(Favorite, { user_id: client.id, business_id: business.id });
    const appointment = (id: string) => manager.findOneByOrFail(Appointment, { id });
    const [pastBefore, startedBefore] = [await appointment(past.id), await appointment(started.id)];

    expect((await user.delete(url)).status).toBe(204);

    expect(await find(business.id)).toMatchObject({
      status: 'HIDDEN',
      deleted_at: expect.any(Date) as Date,
    });
    expect(await appointment(past.id)).toEqual(pastBefore);
    expect(await appointment(started.id)).toEqual(startedBefore);
    expect((await appointment(future.id)).status).toBe('CANCELLED');
    const pending = { appointment_id: future.id, status: 'PENDING' as const };
    expect(await manager.countBy(Notification, pending)).toBe(0);
    expect((await manager.findOneBy(Notification, { id: reminder.id }))?.status).toBe('CANCELLED');
    expect((await manager.findOneBy(EmployeeInvite, { id: invite.id }))?.status).toBe('REVOKED');

    // Nobody can reach it any more.
    expect((await user.get(url)).status).toBe(404);
    expect((await user.patch(url, { name: 'Again' })).status).toBe(404);
    expect((await user.put(`${url}/working-hours`, { days: [] })).status).toBe(404);
    expect((await user.delete(url)).status).toBe(404);
    expect((await user.get('/businesses/mine')).body.items).toEqual([]);
    const favorites = api.app.get(FavoriteService);
    expect((await favorites.list(client.id, { page: 1, page_size: 20 })).items).toEqual([]);
    await expect(favorites.add(client.id, business.id)).rejects.toMatchObject({ status: 404 });
    const service = api.app.get(BusinessService);
    const admin = await make.user();
    await expect(
      service.moderate(business.id, admin.id, { action: 'UNHIDE' }),
    ).rejects.toMatchObject({ status: 404 });
    expect((await user.post(`${url}/submit`)).status).toBe(404);
    await expectSqlState(
      api.db.query(`UPDATE businesses SET status = 'PUBLISHED' WHERE id = $1`, [business.id]),
      '23514',
    );

    // The address is free again.
    const again = await user.post('/businesses', await input({ slug: business.slug }));
    expect(again.status).toBe(201);
  });

  it('keeps a business with a moderation record', async () => {
    const { user, business, url } = await owner();
    const admin = await make.user();
    await api.db.manager.insert(ModerationEvent, {
      business_id: business.id,
      admin_id: admin.id,
      action: 'APPROVE',
    });
    expect((await user.delete(url)).status).toBe(204);
    expect((await find(business.id))?.deleted_at).toBeInstanceOf(Date);
    expect((await user.delete('/users/me')).status).toBe(204);
    expect(await find(business.id)).not.toBeNull();
  });
});
