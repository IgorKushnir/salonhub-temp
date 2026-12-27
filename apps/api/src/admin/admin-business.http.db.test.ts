import {
  type AdminBusinessDetails,
  AdminBusinessDetailsSchema,
  type AdminBusinessItem,
  AdminBusinessItemSchema,
  BusinessQuerySchema,
  defaultWorkingWeek,
  type OwnedBusinessDetails,
  type Paginated,
} from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PublicBusinessService } from '../business/public-business.service';
import { Business, EmployeeProcedure, ModerationEvent } from '../database/entities';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
const make = factories(() => api.db);
const { admin, person, owner, staff } = people(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

type Person = Awaited<ReturnType<typeof person>>;
const DAY = 86_400_000;
const KYIV = { lng: 30.5234, lat: 50.4501 };

/** A business with everything an approval needs. */
async function complete(values: object = {}) {
  const { user, business, url } = await owner(values);
  const city = await make.city();
  await user.put(`${url}/location`, { address: 'Main 1', city_id: city.id, geo: KYIV });
  await user.put(`${url}/working-hours`, { days: defaultWorkingWeek() });
  const procedure = await make.procedure(business.id);
  return { user, business, url, city, procedure, page: `/admin/businesses/${business.id}` };
}
async function waiting(values: object = {}) {
  const salon = await complete(values);
  expect((await salon.user.post(`${salon.url}/submit`)).status).toBe(200);
  return salon;
}
const read = async (user: Person, page: string) =>
  (await user.get(page)).body as AdminBusinessDetails;
async function decide(user: Person, page: string, decision: object) {
  const { updated_at } = await read(user, page);
  return user.post(`${page}/decision`, { updated_at, ...decision });
}
const approve = { action: 'APPROVE' };
const stored = (id: string) => api.db.manager.findOneByOrFail(Business, { id });
const events = (business_id: string) => api.db.manager.countBy(ModerationEvent, { business_id });
/** The waiting businesses of the test; other files may add their own. */
async function queue(user: Person, ids: string[]) {
  const { total } = (await user.get('/admin/businesses')).body as Paginated<AdminBusinessItem>;
  const items: AdminBusinessItem[] = [];
  for (let page = 1; items.length < total && page <= 20; page++) {
    const response = await user.get(`/admin/businesses?page=${page}&page_size=50`);
    const list = response.body as Paginated<AdminBusinessItem>;
    if (!list.items.length) break;
    items.push(...list.items);
  }
  return items.filter((item) => ids.includes(item.id));
}

/** Every key of a value, with the keys of nested objects. */
function keysOf(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) return [...new Set(value.flatMap((item) => keysOf(item, `${path}[]`)))];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, nested]) => {
    const name = path ? `${path}.${key}` : key;
    return [name, ...keysOf(nested, name)];
  });
}

describe('POST /businesses/:id/submit', () => {
  it('sends a complete draft to the admins', async () => {
    const { user, business, url } = await complete();
    const response = await user.post(`${url}/submit`);
    expect(response.status).toBe(200);
    const details = response.body as OwnedBusinessDetails;
    expect(details).toMatchObject({
      status: 'PENDING_REVIEW',
      my_role: 'OWNER',
      missing_for_review: [],
      latest_decision: null,
    });
    expect(Math.abs(Date.parse(details.submitted_at!) - Date.now())).toBeLessThan(60_000);
    expect(await queue(await admin(), [business.id])).toHaveLength(1);
    expect(answer(await user.post(`${url}/submit`))).toEqual([409, 'ILLEGAL_STATUS_TRANSITION']);
  });

  it('names what is missing, the same as the page', async () => {
    const { user, business, url } = await owner();
    const city_id = (await make.city()).id;
    await user.put(`${url}/location`, { address: 'Main 1', city_id, geo: KYIV });
    await make.procedure(business.id, { status: 'INACTIVE' });
    const missing = ['working_hours', 'active_procedure'];
    const response = await user.post(`${url}/submit`);
    expect(answer(response)).toEqual([422, 'NOT_READY_FOR_REVIEW']);
    expect(response.body.missing).toEqual(missing);
    expect((await user.get(url)).body).toMatchObject({
      status: 'DRAFT',
      submitted_at: null,
      missing_for_review: missing,
    });
  });

  it('is only for the owner', async () => {
    const { business, url } = await complete();
    const [manager, employee, stranger] = await Promise.all([
      staff(business.id, 'MANAGER'),
      staff(business.id, 'EMPLOYEE'),
      person(),
    ]);
    expect((await manager.post(`${url}/submit`)).status).toBe(403);
    expect((await employee.post(`${url}/submit`)).status).toBe(403);
    expect((await stranger.post(`${url}/submit`)).status).toBe(404);
    expect((await api.send('post', `${url}/submit`)).status).toBe(401);
    expect((await stored(business.id)).status).toBe('DRAFT');
  });

  it.each(['PUBLISHED', 'HIDDEN'] as const)('refuses a business that is %s', async (status) => {
    const { user, business, url } = await complete();
    await api.db.manager.update(Business, business.id, { status, submitted_at: new Date() });
    expect(answer(await user.post(`${url}/submit`))).toEqual([409, 'ILLEGAL_STATUS_TRANSITION']);
    expect((await stored(business.id)).status).toBe(status);
  });

  it('cannot be replaced by setting the status', async () => {
    const { user, business, url } = await complete();
    for (const values of [{ status: 'PUBLISHED' }, { submitted_at: new Date().toISOString() }]) {
      expect(answer(await user.patch(url, values))).toEqual([400, 'VALIDATION_FAILED']);
    }
    expect((await stored(business.id)).status).toBe('DRAFT');
  });
});

describe('GET /admin/businesses', () => {
  it('lists waiting businesses, the longest waiting first', async () => {
    const user = await admin();
    const [first, second, draft, rejected, deleted] = [
      await waiting(),
      await waiting(),
      await complete(),
      await waiting(),
      await waiting(),
    ];
    const since = (days: number) => ({ submitted_at: new Date(Date.now() - days * DAY) });
    await api.db.manager.update(Business, first.business.id, since(2));
    await api.db.manager.update(Business, second.business.id, since(1));
    await decide(user, rejected.page, { action: 'REJECT', reason: 'No' });
    const event = { admin_id: user.id, business_id: deleted.business.id, action: 'HIDE' as const };
    await api.db.manager.insert(ModerationEvent, { ...event, reason: 'Kept as history' });
    await deleted.user.delete(deleted.url);
    const ids = [first, second, draft, rejected, deleted].map(({ business }) => business.id);
    const order = async () => (await queue(user, ids)).map(({ id }) => id);
    expect(await order()).toEqual([first.business.id, second.business.id]);

    // Editing does not change the place.
    await first.user.patch(first.url, { description: 'New text', name: 'New name' });
    expect(await order()).toEqual([first.business.id, second.business.id]);

    const page = async (query: string) =>
      (await user.get(`/admin/businesses?${query}`)).body as Paginated<AdminBusinessItem>;
    const [one, two] = [await page('page_size=1'), await page('page=2&page_size=1')];
    expect(one).toMatchObject({ page: 1, page_size: 1, items: [{ id: first.business.id }] });
    expect(two.items).toMatchObject([{ id: second.business.id }]);
    expect(one.total).toBeGreaterThanOrEqual(2);
    expect((await user.get('/admin/businesses?page_size=51')).status).toBe(400);
  });

  it('contains only what is needed to recognize a business', async () => {
    const user = await admin();
    const phones = [{ number: '+380441112233' }];
    const { user: boss, business, city } = await waiting({ phones });
    const [item] = await queue(user, [business.id]);
    expect(AdminBusinessItemSchema.parse(item)).toEqual(item);
    expect(Object.keys(item!).sort()).toEqual([
      'approved_before',
      'category',
      'city',
      'id',
      'name',
      'submitted_at',
      'type',
    ]);
    expect(item).toMatchObject({
      name: business.name,
      type: 'SALON',
      category: { en: 'Name', ua: 'Назва' },
      city: city.name,
      approved_before: false,
    });
    const text = JSON.stringify(item);
    for (const secret of [boss.email, boss.id, '+380']) expect(text).not.toContain(secret);
  });
});

describe('GET /admin/businesses/:id', () => {
  /** Private values that must never appear in an answer. */
  const SECRETS = {
    phone: '+380671234567',
    email: 'olha.private@example.com',
    start_date: '2019-03-04',
    client: 'Secret client',
    note: 'Allergic to latex',
  };

  async function furnished() {
    const salon = await waiting({
      description: 'We do nails',
      phones: [{ number: '+380441112233', label: 'Desk' }],
      social_links: { instagram: 'https://instagram.com/anna' },
    });
    const { business, procedure } = salon;
    const { phone, email, start_date } = SECRETS;
    const employee = await make.employee(business.id, {
      phone,
      email,
      start_date,
      position: 'Nail artist',
      bookable: false,
      is_active: false,
    });
    const inactive = await make.procedure(business.id, { name: 'Pedicure', status: 'INACTIVE' });
    await make.procedure(business.id, {
      name: 'Gone',
      status: 'INACTIVE',
      deleted_at: new Date(),
    });
    await make.employee(business.id, {
      first_name: 'Gone',
      is_active: false,
      deleted_at: new Date(),
    });
    await api.db.manager.insert(EmployeeProcedure, {
      employee_id: employee.id,
      procedure_id: procedure.id,
    });
    const client = await make.client(business.id, {
      first_name: SECRETS.client,
      phone: '+380931112233',
      notes: SECRETS.note,
    });
    const worker = await make.employee(business.id);
    await make.appointment(
      { business, employee: worker, procedure, client },
      new Date(Date.now() + DAY).toISOString(),
    );
    return { ...salon, employee, inactive };
  }

  it('returns everything needed to judge a business', async () => {
    const user = await admin();
    const { business, page, procedure, employee, inactive, city } = await furnished();
    const response = await user.get(page);
    expect(response.status).toBe(200);
    const details = response.body as AdminBusinessDetails;
    expect(AdminBusinessDetailsSchema.parse(details)).toEqual(details);
    expect(details).toMatchObject({
      id: business.id,
      slug: business.slug,
      status: 'PENDING_REVIEW',
      description: 'We do nails',
      phones: [{ number: '+380441112233', label: 'Desk' }],
      social_links: { instagram: 'https://instagram.com/anna' },
      owner: { first_name: 'Anna', last_name: 'Koval' },
      location: { address: 'Main 1', geo: KYIV, city: city.name, district: null },
      missing_for_review: [],
      decisions: [],
    });
    expect(details.working_hours.map(({ weekday }) => weekday)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(details.procedures).toHaveLength(2);
    expect(details.procedures.find(({ id }) => id === procedure.id)).toMatchObject({
      name: 'Manicure',
      price: 80000,
      duration_min: 60,
      status: 'ACTIVE',
      employee_ids: [employee.id],
    });
    expect(details.procedures.find(({ id }) => id === inactive.id)?.status).toBe('INACTIVE');
    expect(details.employees.map(({ first_name }) => first_name)).toEqual(['Anna', 'Olha', 'Olha']);
    expect(details.employees.find(({ id }) => id === employee.id)).toMatchObject({
      position: 'Nail artist',
      is_active: false,
      bookable: false,
    });
  });

  it('contains exactly the agreed fields and no private value', async () => {
    const user = await admin({ first_name: 'Admin' });
    const { user: boss, page, business, url } = await furnished();
    const birthday = '1988-02-03';
    await boss.patch('/users/me', { birthday });
    await decide(user, page, { action: 'REJECT', reason: 'No photo' });
    await boss.post(`${url}/submit`);

    const response = await user.get(page);
    // Whoever adds a field has to add it here on purpose.
    expect(keysOf(response.body).sort()).toEqual(
      [
        'id',
        'slug',
        'name',
        'type',
        'category',
        'category.en',
        'category.ua',
        'description',
        'phones',
        'phones[].number',
        'phones[].label',
        'social_links',
        'social_links.instagram',
        'currency',
        'timezone',
        'status',
        'submitted_at',
        'updated_at',
        'missing_for_review',
        'owner',
        'owner.first_name',
        'owner.last_name',
        'location',
        'location.address',
        'location.directions_note',
        'location.geo',
        'location.geo.lat',
        'location.geo.lng',
        'location.city',
        'location.city.en',
        'location.city.ua',
        'location.district',
        'working_hours',
        'working_hours[].weekday',
        'working_hours[].opens_at',
        'working_hours[].closes_at',
        'working_hours[].is_closed',
        'procedures',
        'procedures[].id',
        'procedures[].name',
        'procedures[].category',
        'procedures[].category.id',
        'procedures[].category.name',
        'procedures[].category.name.en',
        'procedures[].category.name.ua',
        'procedures[].group',
        'procedures[].group.id',
        'procedures[].group.name',
        'procedures[].group.name.en',
        'procedures[].group.name.ua',
        'procedures[].duration_min',
        'procedures[].price',
        'procedures[].price_type',
        'procedures[].status',
        'procedures[].online_booking',
        'procedures[].employee_ids',
        'employees',
        'employees[].id',
        'employees[].first_name',
        'employees[].last_name',
        'employees[].position',
        'employees[].role',
        'employees[].is_active',
        'employees[].bookable',
        'decisions',
        'decisions[].action',
        'decisions[].reason',
        'decisions[].created_at',
        'decisions[].admin',
        'decisions[].admin.first_name',
        'decisions[].admin.last_name',
      ].sort(),
    );
    const account = (await boss.get('/users/me')).body as { phone: string };
    const secrets = [
      ...Object.values(SECRETS),
      '+380931112233',
      birthday,
      account.phone,
      boss.email,
      boss.id,
      user.email,
      user.id,
    ];
    const list = await user.get('/admin/businesses?page_size=50');
    for (const secret of secrets) {
      expect(response.text).not.toContain(secret);
      expect(list.text).not.toContain(secret);
    }
    expect(response.text).toContain(business.name);
  });

  it('is not found before it was ever sent, after deletion and when unknown', async () => {
    const user = await admin();
    const [draft, deleted] = [await complete(), await waiting()];
    await deleted.user.delete(deleted.url);
    for (const page of [draft.page, deleted.page, `/admin/businesses/${user.id}`]) {
      expect(answer(await user.get(page))).toEqual([404, 'NOT_FOUND']);
      const body = { ...approve, updated_at: new Date().toISOString() };
      expect((await user.post(`${page}/decision`, body)).status).toBe(404);
    }
  });

  it('reads any number of procedures and employees with the same number of queries', async () => {
    const user = await admin();
    const { business, page } = await waiting();
    const runner = api.db.createQueryRunner();
    const connection = Object.getPrototypeOf(await runner.connect()) as { query: () => unknown };
    await runner.release();
    const count = async () => {
      const query = vi.spyOn(connection, 'query');
      try {
        expect((await user.get(page)).status).toBe(200);
        return query.mock.calls.length;
      } finally {
        query.mockRestore();
      }
    };
    const few = await count();
    expect(few).toBeGreaterThan(5);
    for (let i = 0; i < 5; i++) {
      const [employee, procedure] = [
        await make.employee(business.id),
        await make.procedure(business.id),
      ];
      const assignment = { employee_id: employee.id, procedure_id: procedure.id };
      await api.db.manager.insert(EmployeeProcedure, assignment);
    }
    expect(await count()).toBe(few);
    expect((await read(user, page)).procedures).toHaveLength(6);
  });
});

describe('POST /admin/businesses/:id/decision', () => {
  const search = async (id: string, city: string) => {
    const query = BusinessQuerySchema.parse({ city });
    const { items } = await api.app.get(PublicBusinessService).search(query);
    return items.some((item) => item.id === id);
  };

  it('approves a business, which is public at once', async () => {
    const user = await admin({ first_name: 'Olena' });
    const { business, page, city, user: boss, url } = await waiting();
    expect(await search(business.id, city.slug)).toBe(false);
    const response = await decide(user, page, approve);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'PUBLISHED',
      decisions: [{ action: 'APPROVE', reason: null, admin: { first_name: 'Olena' } }],
    });
    expect(await search(business.id, city.slug)).toBe(true);
    expect(await queue(user, [business.id])).toEqual([]);
    expect(
      await api.db.manager.findOneBy(ModerationEvent, { business_id: business.id }),
    ).toMatchObject({ admin_id: user.id, action: 'APPROVE' });
    const again = await decide(user, page, approve);
    expect(answer(again)).toEqual([409, 'ILLEGAL_STATUS_TRANSITION']);
    expect((await boss.get(url)).body.latest_decision.action).toBe('APPROVE');
  });

  it('rejects with a reason the staff can read, and the owner sends it again', async () => {
    const user = await admin();
    const { business, page, user: boss, url, city } = await waiting();
    for (const reason of [undefined, '   ']) {
      const refused = await decide(user, page, { action: 'REJECT', reason });
      expect(answer(refused)).toEqual([400, 'VALIDATION_FAILED']);
    }
    expect((await stored(business.id)).status).toBe('PENDING_REVIEW');
    const reason = 'Add a description';
    expect((await decide(user, page, { action: 'REJECT', reason })).status).toBe(200);
    expect(await search(business.id, city.slug)).toBe(false);

    const manager = await staff(business.id, 'MANAGER');
    for (const reader of [boss, manager]) {
      const response = await reader.get(url);
      expect(response.body).toMatchObject({ status: 'REJECTED' });
      expect(response.body.latest_decision).toEqual({
        action: 'REJECT',
        reason,
        created_at: expect.any(String) as string,
      });
      expect(response.text).not.toContain(user.id);
    }
    const again = await boss.post(`${url}/submit`);
    expect(again.body).toMatchObject({ status: 'PENDING_REVIEW', latest_decision: { reason } });
  });

  it('is only for admins, and takes the admin from the session', async () => {
    const [user, { user: boss, business, page }] = [await admin(), await waiting()];
    const { updated_at } = await stored(business.id);
    const body = { ...approve, updated_at: updated_at.toISOString() };
    expect((await boss.post(`${page}/decision`, body)).status).toBe(403);
    const foreign = await user.post(`${page}/decision`, { ...body, admin_id: boss.id });
    expect(answer(foreign)).toEqual([400, 'VALIDATION_FAILED']);
    for (const action of ['HIDE', 'UNHIDE']) {
      expect((await user.post(`${page}/decision`, { ...body, action })).status).toBe(400);
    }
    expect((await stored(business.id)).status).toBe('PENDING_REVIEW');
    expect(await events(business.id)).toBe(0);
  });

  it('refuses to approve what is no longer complete, but can reject it', async () => {
    const user = await admin();
    const { user: boss, business, page, url, procedure } = await waiting();
    expect((await boss.delete(`${url}/procedures/${procedure.id}`)).status).toBe(204);
    const response = await decide(user, page, approve);
    expect(answer(response)).toEqual([422, 'NOT_READY_FOR_REVIEW']);
    expect(response.body.missing).toEqual(['active_procedure']);
    expect((await stored(business.id)).status).toBe('PENDING_REVIEW');
    expect((await read(user, page)).missing_for_review).toEqual(['active_procedure']);
    const rejected = await decide(user, page, { action: 'REJECT', reason: 'No procedures' });
    expect(rejected.status).toBe(200);
  });

  it('refuses a decision about an older version', async () => {
    const user = await admin();
    const { user: boss, business, page, url } = await waiting();
    const { updated_at } = await read(user, page);
    await boss.patch(url, { description: 'Swapped text' });
    for (const decision of [approve, { action: 'REJECT', reason: 'No' }]) {
      const response = await user.post(`${page}/decision`, { ...decision, updated_at });
      expect(answer(response)).toEqual([409, 'BUSINESS_CHANGED']);
    }
    expect((await stored(business.id)).status).toBe('PENDING_REVIEW');
    expect(await events(business.id)).toBe(0);
    expect((await decide(user, page, approve)).status).toBe(200);
  });

  it('stores one of two simultaneous decisions', async () => {
    const [first, second] = await Promise.all([admin(), admin()]);
    const { business, page } = await waiting();
    const responses = await Promise.all([
      decide(first, page, approve),
      decide(second, page, { action: 'REJECT', reason: 'No' }),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await events(business.id)).toBe(1);
  });

  it('never publishes a name the admin has not seen', async () => {
    const user = await admin();
    for (let round = 0; round < 8; round++) {
      const { user: boss, business, page, url } = await waiting({ name: 'Seen' });
      const { updated_at } = await read(user, page);
      await Promise.all([
        boss.patch(url, { name: 'Unseen' }),
        user.post(`${page}/decision`, { ...approve, updated_at }),
      ]);
      const { name, status } = await stored(business.id);
      expect(name).toBe('Unseen');
      expect(status).toBe('PENDING_REVIEW');
    }
  });
});

describe('changes of an approved business', () => {
  async function published() {
    const user = await admin();
    const salon = await waiting({ description: 'Text' });
    expect((await decide(user, salon.page, approve)).status).toBe(200);
    return { ...salon, admin: user };
  }

  it('wait for a new approval when the name, description or category changes', async () => {
    const { admin: user, business, page, url, city } = await published();
    const manager = await staff(business.id, 'MANAGER');
    const search = async () => {
      const query = BusinessQuerySchema.parse({ city: city.slug });
      return (await api.app.get(PublicBusinessService).search(query)).total;
    };
    const changes = [
      { name: 'New name' },
      { description: null },
      { category_id: (await make.category()).id },
    ];
    for (const change of changes) {
      expect(await search()).toBe(1);
      const before = Date.now();
      const response = await manager.patch(url, change);
      expect(response.body).toMatchObject({ ...change, status: 'PENDING_REVIEW' });
      expect((await stored(business.id)).submitted_at!.getTime()).toBeGreaterThan(before - 5_000);
      expect(await search()).toBe(0);
      expect((await queue(user, [business.id]))[0]?.approved_before).toBe(true);
      expect((await decide(user, page, approve)).status).toBe(200);
    }
    expect(await search()).toBe(1);
  });

  it('are public at once in all other fields', async () => {
    const { user, business, url, city } = await published();
    const { submitted_at } = await stored(business.id);
    const same = { name: business.name, description: 'Text', category_id: business.category_id };
    const phones = [{ number: '+380441112233' }];
    const social_links = { website: 'https://anna.example' };
    const patches = [{ ...same, phones }, { social_links }, { slug: `${business.slug}-2` }];
    for (const patch of patches) {
      expect((await user.patch(url, patch)).body.status).toBe('PUBLISHED');
    }
    await user.put(`${url}/location`, { address: 'Main 2', city_id: city.id, geo: KYIV });
    await user.put(`${url}/working-hours`, { days: defaultWorkingWeek().slice(0, 2) });
    const group_id = (await make.group()).id;
    const procedure = { group_id, name: 'New', duration_min: 30, price_type: 'FREE' };
    expect((await user.post(`${url}/procedures`, procedure)).status).toBe(201);
    const employee = { first_name: 'Olha', last_name: 'Koval', bookable: true };
    expect((await user.post(`${url}/employees`, employee)).status).toBe(201);
    expect(await stored(business.id)).toMatchObject({ status: 'PUBLISHED', submitted_at, phones });
  });

  it('keep the visits', async () => {
    const { user, business, url, procedure } = await published();
    const [employee, client] = await Promise.all([
      make.employee(business.id),
      make.client(business.id),
    ]);
    const starts_at = new Date(Date.now() + DAY).toISOString();
    const visit = await make.appointment({ business, employee, procedure, client }, starts_at);
    expect((await user.patch(url, { name: 'New' })).body.status).toBe('PENDING_REVIEW');
    const [found] = (await api.db.query('SELECT status FROM appointments WHERE id = $1', [
      visit.id,
    ])) as { status: string }[];
    expect(found?.status).toBe('SCHEDULED');
  });

  it.each(['DRAFT', 'REJECTED', 'PENDING_REVIEW', 'HIDDEN'] as const)(
    'leave the status %s as it is',
    async (status) => {
      const { user, business, url } = await complete();
      const submitted_at = new Date(Date.now() - DAY);
      await api.db.manager.update(Business, business.id, { status, submitted_at });
      expect((await user.patch(url, { name: 'New name' })).body.status).toBe(status);
      expect((await stored(business.id)).submitted_at).toEqual(submitted_at);
    },
  );
});
