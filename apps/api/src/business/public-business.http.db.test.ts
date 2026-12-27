import type { BusinessCard, Paginated, PublicBusinessDetails } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Business,
  BusinessLocation,
  Category,
  City,
  District,
  Employee,
  Media,
  Procedure,
  Review,
  User,
} from '../database/entities';
import { uniqueSlug } from '../test/database';
import { type Api, startApi } from '../test/http';
import { markets } from '../test/market';
import { answer, people } from '../test/people';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const { make, market, group } = markets(() => api);
const { admin, person } = people(() => api);

const list = async (query: Record<string, string | number>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) search.set(key, String(value));
  const response = await api.send('get', `/businesses?${search}`);
  expect(response.status).toBe(200);
  return response.body as Paginated<BusinessCard>;
};
const names = async (query: Record<string, string | number>) =>
  (await list(query)).items.map((item) => item.name);
const details = (slug: string) => api.send('get', `/businesses/by-slug/${slug}`);
const image = (owner_type: 'BUSINESS' | 'PROCEDURE', owner_id: string, values: object = {}) =>
  api.db.manager.insert(Media, {
    owner_type,
    owner_id,
    kind: 'GALLERY',
    storage_key: uniqueSlug('key'),
    ...values,
  });
const countQueries = async (run: () => Promise<unknown>) => {
  const { logger } = api.db;
  let count = 0;
  const counter = { ...logger, logQuery: () => void count++ };
  Object.assign(api.db, { logger: counter });
  const { logging } = api.db.options;
  Object.assign(api.db.options, { logging: ['query'] });
  try {
    await run();
  } finally {
    Object.assign(api.db, { logger });
    Object.assign(api.db.options, { logging });
  }
  return count;
};

describe('GET /businesses', () => {
  it('lists published businesses of a city to anybody', async () => {
    const { city, open } = await market();
    const { open: elsewhere } = await market();
    await open({ name: 'Open' });
    await elsewhere({ name: 'Elsewhere' });
    for (const status of ['DRAFT', 'PENDING_REVIEW', 'REJECTED', 'HIDDEN'] as const) {
      await open({ name: status, status });
    }
    expect(await names({ city: city.slug })).toEqual(['Open']);
    expect(await names({ city: 'no-such-city' })).toEqual([]);
    expect(await names({ city: city.slug, category: 'no-such-category' })).toEqual([]);
    expect(await names({ city: city.slug, district: 'no-such-district' })).toEqual([]);
    for (const query of ['district=podilskyi', 'page_size=500', 'q=a', 'sort=cheap']) {
      expect((await api.send('get', `/businesses?${query}`)).status).toBe(400);
    }
  });

  it('filters by district', async () => {
    const { city, open } = await market();
    const { manager } = api.db;
    const district = await manager.save(
      manager.create(District, { city_id: city.id, slug: 'podil', name: city.name }),
    );
    const { id } = await open({ name: 'Podil' });
    await open({ name: 'Center' });
    await manager.update(BusinessLocation, { business_id: id }, { district_id: district.id });
    expect(await names({ city: city.slug, district: 'podil' })).toEqual(['Podil']);
  });

  it('matches the main category and active procedures, once each', async () => {
    const { city, open } = await market();
    const [hair, nails] = [await make.category(), await make.category()];
    const { id } = await open({ category_id: hair.id });
    const manicure = await group('Manicure', 'Манікюр', nails.id);
    const procedures = [
      await make.procedure(id, { group_id: manicure.id }),
      await make.procedure(id, { group_id: manicure.id }),
    ];
    const total = async (category: string) => (await list({ city: city.slug, category })).total;
    expect(await total(hair.slug)).toBe(1);
    expect(await total(nails.slug)).toBe(1);
    for (const procedure of procedures) {
      await api.db.manager.update(Procedure, procedure.id, { status: 'INACTIVE' });
    }
    expect(await total(nails.slug)).toBe(0);
    expect(await total(hair.slug)).toBe(1);
  });

  it('orders by the weighted rating', async () => {
    const { city, open } = await market();
    await open({ name: 'bad', rating_avg: 1, reviews_count: 1 });
    await open({ name: 'none' });
    await open({ name: 'one', rating_avg: 5, reviews_count: 1 });
    await open({ name: 'many', rating_avg: 4.9, reviews_count: 200 });
    expect(await names({ city: city.slug })).toEqual(['many', 'one', 'none', 'bad']);
  });

  it('orders new businesses by their first publication', async () => {
    const { city, open } = await market();
    const day = 86_400_000;
    await open({ name: 'yesterday', published_at: new Date(Date.now() - day) });
    const old = await open({ name: 'today' });
    await api.db.query(
      `UPDATE businesses SET created_at = now() - interval '1 year' WHERE id = $1`,
      [old.id],
    );
    expect(await names({ city: city.slug, sort: 'new' })).toEqual(['today', 'yesterday']);
  });

  it('returns each of 30 equal businesses once over the pages', async () => {
    const { city, open } = await market();
    await Promise.all(Array.from({ length: 30 }, () => open({ published_at: null })));
    for (const sort of ['popular', 'new']) {
      const ids = new Set<string>();
      for (let page = 1; page <= 5; page++) {
        const { items, total } = await list({ city: city.slug, sort, page, page_size: 7 });
        expect(total).toBe(30);
        expect(items).toHaveLength(page < 5 ? 7 : 2);
        items.forEach((item) => ids.add(item.id));
      }
      expect(ids.size).toBe(30);
    }
    expect(await list({ city: city.slug, page: 9 })).toMatchObject({ items: [], total: 30 });
  });

  it('shows only the fields of a card, with three procedures', async () => {
    const { city, open } = await market();
    const { id, category_id, slug } = await open({
      phones: [{ number: '+380441112233' }],
      social_links: { website: 'https://anna.example' },
    });
    const category = await make.category();
    const chosen = await group('Lashes', 'Вії', category.id);
    for (const name of ['B', 'A', 'D', 'C']) await make.procedure(id, { name });
    await make.procedure(id, { name: 'Z', group_id: chosen.id, price: 5000, price_type: 'FROM' });
    await make.procedure(id, { name: '0', status: 'INACTIVE' });
    await image('BUSINESS', id, { kind: 'LOGO', storage_key: 'logo' });
    await image('BUSINESS', id, { storage_key: 'second', sort: 2 });
    await image('BUSINESS', id, { storage_key: 'first', sort: 1 });

    const { items } = await list({ city: city.slug });
    const main = await api.db.manager.findOneByOrFail(Category, { id: category_id });
    expect(items).toEqual([
      {
        id,
        slug,
        name: 'Nails by Anna',
        type: 'SALON',
        currency: 'UAH',
        rating_avg: 0,
        reviews_count: 0,
        category: { slug: main.slug, name: main.name },
        address: 'Khreshchatyk 1',
        city: { slug: city.slug, name: city.name, region: null },
        image: expect.objectContaining({ storage_key: 'first', kind: 'GALLERY' }) as object,
        procedures: ['A', 'B', 'C'].map((name) => ({
          id: expect.any(String) as string,
          name,
          price: 80000,
          price_type: 'FIXED',
        })),
      },
    ]);
    expect(Object.keys(items[0]!.image!).sort()).toEqual(['id', 'kind', 'storage_key', 'variants']);

    await image('BUSINESS', id, { kind: 'COVER', storage_key: 'cover', sort: 9 });
    const [found] = (await list({ city: city.slug, category: category.slug })).items;
    expect(found!.image!.storage_key).toBe('cover');
    expect(found!.procedures.map(({ name }) => name)).toEqual(['Z', 'A', 'B']);
  });

  it('needs the same number of queries for 1 and for 24 businesses', async () => {
    const [few, many] = [await market(), await market()];
    const fill = async (open: typeof few.open) => {
      const { id } = await open();
      await make.procedure(id);
      await image('BUSINESS', id);
    };
    await fill(few.open);
    await Promise.all(Array.from({ length: 24 }, () => fill(many.open)));
    const count = (city: City) => countQueries(() => list({ city: city.slug, page_size: 24 }));
    const one = await count(few.city);
    expect(one).toBeGreaterThan(0);
    expect(await count(many.city)).toBe(one);
  });
});

describe('GET /businesses by text', () => {
  it('finds beginnings of words of the business, its services and the catalog', async () => {
    const { city, open } = await market();
    const { id } = await open({ name: 'Салон Анна' });
    await open({ name: 'Салон Анна без послуг' });
    const manicure = await group('Nail care', 'Догляд за нігтями');
    await make.procedure(id, { name: 'Манікюр з покриттям', group_id: manicure.id });
    const find = (q: string) => names({ city: city.slug, q });
    expect(await find('манік')).toEqual(['Салон Анна']);
    expect(await find('АННА манікюр')).toEqual(['Салон Анна']);
    expect(await find('nail')).toEqual(['Салон Анна']);
    expect(await find('ніг догл')).toEqual(['Салон Анна']);
    expect(await find('салон')).toHaveLength(2);
    // The middle of a word.
    expect(await find('нікюр')).toEqual([]);
    // Two words of which one is missing.
    expect(await find('анна педикюр')).toEqual([]);
  });

  it('takes special characters literally', async () => {
    const { city, open } = await market();
    await open({ name: '100 brows' });
    await open({ name: 'Other' });
    const find = (q: string) => names({ city: city.slug, q });
    for (const q of ['%%', '__', "''", '\\\\', '&|', ':*', '💅💅'])
      expect(await find(q)).toEqual([]);
    expect(await find('100%')).toEqual(['100 brows']);
    expect(await find("br'ows & !(")).toEqual(['100 brows']);
  });
});

describe('lists of cities and categories', () => {
  it('agree with the public search', async () => {
    const [first, second, empty, inactive] = [
      await market(),
      await market(),
      await market(),
      await market(),
    ];
    const categories = await Promise.all(Array.from({ length: 4 }, () => make.category()));
    const [hair, nails, massage, off] = categories as [Category, Category, Category, Category];
    const nailGroup = await group('Manicure', 'Манікюр', nails.id);
    const massageGroup = await group('Back', 'Спина', massage.id);
    const salon = await first.open({ category_id: hair.id });
    await make.procedure(salon.id, { group_id: nailGroup.id });
    await make.procedure(salon.id, { group_id: massageGroup.id, status: 'INACTIVE' });
    await first.open({ category_id: massage.id, status: 'DRAFT' });
    await second.open({ category_id: massage.id });
    await second.open({ category_id: off.id });
    await empty.open({ category_id: hair.id, status: 'HIDDEN' });
    await inactive.open({ category_id: hair.id });
    await api.db.manager.update(Category, off.id, { is_active: false });
    await api.db.manager.update(City, inactive.city.id, { is_active: false });

    const cities = (await api.send('get', '/cities/with-businesses')).body as { slug: string }[];
    const listed = cities.map(({ slug }) => slug);
    for (const { city } of [first, second, empty, inactive]) {
      const found = (await list({ city: city.slug })).total > 0;
      // At most 60 are listed, but other test files make no more cities than that.
      expect(listed.includes(city.slug)).toBe(found);
      const { body } = await api.send('get', `/catalog/with-businesses?city=${city.slug}`);
      const expected: string[] = [];
      for (const { slug } of categories) {
        if ((await list({ city: city.slug, category: slug })).total) expected.push(slug);
      }
      expect([...(body as string[])].sort()).toEqual(expected.sort());
    }
    const { body } = await api.send('get', `/catalog/with-businesses?city=${first.city.slug}`);
    expect([...(body as string[])].sort()).toEqual([hair.slug, nails.slug].sort());
    expect((await api.send('get', '/catalog/with-businesses?city=no-such-city')).body).toEqual([]);
    expect((await api.send('get', '/catalog/with-businesses')).status).toBe(400);
  });
});

describe('GET /businesses/by-slug/:slug', () => {
  const PUBLIC_KEYS = [
    'category',
    'currency',
    'description',
    'employees',
    'id',
    'images',
    'location',
    'name',
    'phones',
    'procedures',
    'rating_avg',
    'reviews_count',
    'slug',
    'social_links',
    'timezone',
    'type',
    'working_hours',
  ];

  it('gives anybody the public details', async () => {
    const { city, open } = await market();
    const { id, slug } = await open({ description: 'Text' });
    const active = await make.procedure(id, { name: 'Active' });
    await make.procedure(id, { name: 'Inactive', status: 'INACTIVE' });
    const removed = { name: 'Removed', status: 'INACTIVE' as const, deleted_at: new Date() };
    const old = await make.procedure(id, removed);
    await image('PROCEDURE', old.id);
    await image('PROCEDURE', active.id, { storage_key: 'p1', sort: 1 });
    await image('PROCEDURE', active.id, { storage_key: 'p0', sort: 0 });
    await image('BUSINESS', id, { storage_key: 'g1', sort: 1 });
    await image('BUSINESS', id, { storage_key: 'g0', sort: 0 });
    await image('BUSINESS', id, { storage_key: 'cover', kind: 'COVER' });
    await image('BUSINESS', id, { storage_key: 'logo', kind: 'LOGO' });
    const contacts = { phone: '+380501112233', email: 'olha@example.com' };
    await make.employee(id, {
      first_name: 'Olha',
      bookable: true,
      position: 'Master',
      ...contacts,
    });
    await make.employee(id, { first_name: 'Away', bookable: true, is_active: false });
    await make.employee(id, { first_name: 'Office', bookable: false });

    const response = await details(slug);
    expect(response.status).toBe(200);
    const body = response.body as PublicBusinessDetails;
    expect(Object.keys(body).sort()).toEqual(PUBLIC_KEYS);
    expect(body.images.map((item) => item.storage_key)).toEqual(['logo', 'cover', 'g0', 'g1']);
    expect(body.location).toEqual({
      address: 'Khreshchatyk 1',
      directions_note: null,
      geo: { lng: 30.5, lat: 50.4 },
      city: { slug: city.slug, name: city.name, region: null },
      district: null,
    });
    expect(body.working_hours).toEqual([
      { weekday: 1, opens_at: '09:00', closes_at: '18:00', is_closed: false },
    ]);
    expect(body.procedures).toHaveLength(1);
    expect(Object.keys(body.procedures[0]!).sort()).toEqual([
      'category',
      'duration_min',
      'group',
      'id',
      'images',
      'is_bookable',
      'name',
      'price',
      'price_type',
    ]);
    expect(body.procedures[0]!.images.map((item) => item.storage_key)).toEqual(['p0', 'p1']);
    expect(body.employees).toEqual([
      {
        id: expect.any(String) as string,
        first_name: 'Olha',
        last_name: 'Koval',
        position: 'Master',
        avatar: null,
      },
    ]);
    expect(JSON.stringify(body)).not.toMatch(
      /owner_id|"status"|user_id|deleted_at|\+380501112233|olha@example/,
    );
  });

  it.each(['DRAFT', 'PENDING_REVIEW', 'REJECTED', 'HIDDEN'] as const)(
    'does not find a business that is %s',
    async (status) => {
      const { open } = await market();
      const { slug } = await open({ status });
      expect((await details(slug)).status).toBe(404);
      expect((await api.send('get', `/businesses/by-slug/${slug}/reviews`)).status).toBe(404);
    },
  );

  it('does not find a deleted or unknown business', async () => {
    const { open } = await market();
    const { slug } = await open({ status: 'HIDDEN', deleted_at: new Date() });
    expect((await details(slug)).status).toBe(404);
    expect((await details('no-such-business')).status).toBe(404);
  });

  it('needs the same number of queries for 1 and for 20 procedures with images', async () => {
    const { open } = await market();
    const [small, large] = [await open(), await open()];
    await make.procedure(small.id);
    for (let i = 0; i < 20; i++) {
      const { id } = await make.procedure(large.id);
      for (const sort of [0, 1, 2]) await image('PROCEDURE', id, { sort });
    }
    const few = await countQueries(() => details(small.slug));
    expect(few).toBeGreaterThan(0);
    expect(await countQueries(() => details(large.slug))).toBe(few);
    expect((await details(large.slug)).body.procedures).toHaveLength(20);
  });

  it('leads from every earlier address to the current one', async () => {
    const { user, business, url } = await owned();
    const slugs = [business.slug, uniqueSlug('second'), uniqueSlug('third')] as const;
    for (const slug of slugs.slice(1)) {
      expect((await user.patch(url, { slug })).status).toBe(200);
    }
    for (const slug of slugs) expect((await details(slug)).body.slug).toBe(slugs[2]);

    // A business that nobody can see does not take the address over, a public one does.
    const { open } = await market();
    const other = await open({ slug: slugs[0], status: 'DRAFT' });
    expect((await details(slugs[0])).body.id).toBe(business.id);
    await api.db.manager.update(Business, other.id, { status: 'PUBLISHED' });
    expect((await details(slugs[0])).body.id).toBe(other.id);

    // The last business that had an address owns it.
    const next = uniqueSlug('next');
    await api.db.manager.update(Business, other.id, { owner_id: user.id });
    await api.db.manager.update(
      Employee,
      { business_id: business.id, role: 'OWNER' },
      { bookable: true },
    );
    await make.employee(other.id, { user_id: user.id, role: 'OWNER' });
    expect((await user.patch(`/businesses/${other.id}`, { slug: next })).status).toBe(200);
    expect((await details(slugs[0])).body.id).toBe(other.id);

    await api.db.manager.update(Business, business.id, { status: 'HIDDEN' });
    expect((await details(slugs[1])).status).toBe(404);
  });

  it('forgets the earlier address of a business that was never public', async () => {
    const { user, business, url } = await owned({ status: 'DRAFT', published_at: null });
    const slug = uniqueSlug('new');
    expect((await user.patch(url, { slug })).status).toBe(200);
    await api.db.manager.update(Business, business.id, { status: 'PUBLISHED' });
    expect((await details(business.slug)).status).toBe(404);
    expect((await details(slug)).status).toBe(200);
  });

  async function owned(values: object = {}) {
    const user = await person();
    const { open } = await market();
    const business = await open({ owner_id: user.id, ...values });
    await make.employee(business.id, { user_id: user.id, role: 'OWNER' });
    return { user, business, url: `/businesses/${business.id}` };
  }
});

describe('GET /businesses/by-slug/:slug/reviews', () => {
  it('lists published reviews without private data, newest first', async () => {
    const { open } = await market();
    const salon = await make.salon();
    const { slug } = await open();
    const { id: business_id } = await api.db.manager.findOneByOrFail(Business, { slug });
    const review = async (values: object, days: number) => {
      const visit = await make.appointment(salon, new Date(Date.UTC(2026, 0, days)).toISOString());
      const user = await make.user({ first_name: 'Iryna', last_name: 'Bondar' });
      const { manager } = api.db;
      const saved = await manager.save(
        manager.create(Review, {
          appointment_id: visit.id,
          business_id,
          employee_id: salon.employee.id,
          user_id: user.id,
          rating: 5,
          ...values,
        }),
      );
      await manager.query('UPDATE reviews SET created_at = $2 WHERE id = $1', [
        saved.id,
        new Date(Date.UTC(2026, 0, days)),
      ]);
      return { ...saved, user };
    };
    const first = await review({ text: 'Good' }, 1);
    await review({ status: 'HIDDEN', moderation_reason: 'Spam' }, 2);
    const last = await review({ rating: 4, reply_text: 'Thanks', replied_at: new Date() }, 3);
    await api.db.manager.update(User, last.user.id, {
      email: null,
      phone: null,
      deleted_at: new Date(),
    });
    await api.db.manager.update(Employee, salon.employee.id, {
      deleted_at: new Date(),
      is_active: false,
    });

    const read = (query = '') => api.send('get', `/businesses/by-slug/${slug}/reviews${query}`);
    const { status, body } = await read();
    expect(status).toBe(200);
    const employee = { first_name: 'Olha', last_name: 'Koval' };
    expect(body).toEqual({
      items: [
        {
          id: last.id,
          rating: 4,
          text: null,
          reply_text: 'Thanks',
          replied_at: expect.any(String) as string,
          created_at: '2026-01-03T00:00:00.000Z',
          author: null,
          employee,
        },
        {
          id: first.id,
          rating: 5,
          text: 'Good',
          reply_text: null,
          replied_at: null,
          created_at: '2026-01-01T00:00:00.000Z',
          author: { first_name: 'Iryna', last_name: 'Bondar' },
          employee,
        },
      ],
      total: 2,
      page: 1,
      page_size: 20,
    });
    expect((await read('?page=2&page_size=1')).body.items).toMatchObject([{ id: first.id }]);
  });
});

it('keeps the public paths apart from the private ones', async () => {
  const user = await admin();
  const { open } = await market();
  const { id } = await open();
  expect(answer(await api.send('get', `/businesses/${id}`))).toEqual([401, 'UNAUTHORIZED']);
  expect((await user.get(`/businesses/${id}`)).status).toBe(404);
  expect((await api.send('get', '/businesses/mine')).status).toBe(401);
});
