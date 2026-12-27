import type { BusinessCard, Paginated } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Business, Category, City } from '../database/entities';
import { recreateMigratedDatabase, testDatabaseUrl } from '../test/database';
import { type Api, startApi } from '../test/http';
import { markets } from '../test/market';

// Its own database: only 60 cities are listed, and the other test files make more than that.
const url = testDatabaseUrl('_test_cities');
let api: Api;
beforeAll(async () => {
  await recreateMigratedDatabase(url);
  api = await startApi({ DATABASE_URL: url });
});
afterAll(() => api?.close());

const { make, market, group } = markets(() => api);

const list = async (query: Record<string, string>) => {
  const response = await api.send('get', `/businesses?${new URLSearchParams(query)}`);
  expect(response.status).toBe(200);
  return response.body as Paginated<BusinessCard>;
};

describe('cities and categories with businesses', () => {
  it('counts only published businesses', async () => {
    const { city, open } = await market();
    await open();
    const second = await open();
    await open({ status: 'DRAFT' });
    const find = async () => {
      const { body } = await api.send('get', '/cities/with-businesses');
      return (body as { slug: string }[]).find(({ slug }) => slug === city.slug);
    };
    expect(await find()).toEqual({
      slug: city.slug,
      name: city.name,
      region: null,
      businesses_count: 2,
    });
    await api.db.manager.update(
      Business,
      { status: 'PUBLISHED', id: second.id },
      { status: 'HIDDEN' },
    );
    expect(await find()).toMatchObject({ businesses_count: 1 });
    await api.db.query(
      `UPDATE businesses SET status = 'HIDDEN' FROM business_locations AS location
       WHERE location.business_id = businesses.id AND location.city_id = $1`,
      [city.id],
    );
    expect(await find()).toBeUndefined();
  });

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
