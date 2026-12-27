import { type City as CityView, CitySchema } from '@salonhub/shared';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Business, City } from '../database/entities';
import { seed } from '../database/seed.service';
import { uniqueSlug } from '../test/database';
import { type Api, startApi } from '../test/http';
import { markets } from '../test/market';

let api: Api;
beforeAll(async () => {
  api = await startApi();
  await seed(api.db);
});
afterAll(() => api?.close());

const search = async (text?: string) => {
  const query = text === undefined ? '' : `?search=${encodeURIComponent(text)}`;
  const response = await api.send('get', `/cities${query}`);
  expect(response.status).toBe(200);
  return CitySchema.array().parse(response.body) as CityView[];
};
const slugs = async (text?: string) => (await search(text)).map((city) => city.slug);

describe('GET /cities', () => {
  it.each([
    ['бров', 'brovary'],
    ['Brov', 'brovary'],
    ['БРОВ', 'brovary'],
    ['ріг', 'kryvyi-rih'],
    ['камянець', 'kamianets-podilskyi'],
    ['Кам’янець-Под', 'kamianets-podilskyi'],
    ['камянець под', 'kamianets-podilskyi'],
    ['podil', 'kamianets-podilskyi'],
  ])('finds by %s', async (text, slug) => {
    expect(await slugs(text)).toContain(slug);
  });

  it('puts names that begin with the text first, then larger cities', async () => {
    const found = await search('ки');
    expect(found[0]?.slug).toBe('kyiv');
    const begins = found.map((city) => city.name.ua.toLowerCase().startsWith('ки'));
    expect(begins).toEqual([...begins].sort((a, b) => Number(b) - Number(a)));
  });

  it('returns the 20 largest cities without a text', async () => {
    const found = await search();
    expect(found).toHaveLength(20);
    expect(found[0]?.slug).toBe('kyiv');
    const sizes = found.map((city) => city.population!);
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(await slugs('  ')).toEqual(found.map((city) => city.slug));
  });

  it('takes special characters literally', async () => {
    expect(await search('%')).toEqual([]);
    expect(await search('_')).toEqual([]);
    expect((await api.send('get', `/cities?search=${'a'.repeat(121)}`)).status).toBe(400);
  });

  it('does not return an inactive city', async () => {
    const name = uniqueSlug('hidden');
    const values = { slug: name, name: { en: name, ua: name } };
    await api.db.manager.insert(City, { ...values, is_active: false });
    expect(await search(name)).toEqual([]);
    await api.db.manager.update(City, { slug: name }, { is_active: true });
    // Added by hand: no code, region or center.
    expect(await search(name)).toMatchObject([{ ...values, region: null, center: null }]);
  });

  it('tells places with one name apart by the region', async () => {
    const found = (await search('Степове')).filter((city) => city.name.ua === 'Степове');
    expect(found.length).toBeGreaterThan(1);
    expect(new Set(found.map((city) => city.region!.ua)).size).toBe(found.length);
    expect(found.map((city) => city.region!.ua)).toContain(
      'Харківська область, Краснокутська громада, селище 065',
    );
  });
});

describe('GET /cities/:id', () => {
  const get = async (slug: string) => {
    const { id } = await api.db.manager.findOneByOrFail(City, { slug });
    return api.send('get', `/cities/${id}`);
  };

  it('returns the region, center and districts', async () => {
    const brovary = await get('brovary');
    expect(brovary.body).toMatchObject({
      name: { en: 'Brovary', ua: 'Бровари' },
      region: { en: 'Kyiv region', ua: 'Київська область' },
      districts: [],
    });
    const { lng, lat } = brovary.body.center as { lng: number; lat: number };
    const [{ distance }] = (await api.db.query(
      `SELECT ST_Distance(ST_MakePoint($1, $2)::geography, ST_MakePoint(30.791, 50.511)::geography)
         AS distance`,
      [lng, lat],
    )) as [{ distance: number }];
    expect(distance).toBeLessThan(5000);
    expect((await get('kyiv')).body.districts).toHaveLength(10);
  });

  it('returns an inactive city, but not an unknown one', async () => {
    const slug = uniqueSlug('inactive');
    await api.db.manager.insert(City, { slug, name: { en: 'A', ua: 'А' }, is_active: false });
    expect((await get(slug)).body).toMatchObject({ slug, center: null, districts: [] });
    expect((await api.send('get', `/cities/${randomUUID()}`)).status).toBe(404);
  });
});

describe('cities with businesses', () => {
  const { market } = markets(() => api);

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

  it('limits the search only when asked', async () => {
    const { city, open } = await market();
    const name = uniqueSlug('Zhytlo');
    await api.db.manager.update(City, city.id, { name: { en: name, ua: name } });
    const find = async (limit: string) => {
      const query = `/cities?search=${name}${limit}`;
      return ((await api.send('get', query)).body as CityView[]).map(({ slug }) => slug);
    };
    expect(await find('&with_businesses=true')).toEqual([]);
    expect(await find('&with_businesses=false')).toEqual([city.slug]);
    expect(await find('')).toEqual([city.slug]);
    await open();
    expect(await find('&with_businesses=true')).toEqual([city.slug]);
    expect((await api.send('get', '/cities?with_businesses=maybe')).status).toBe(400);
  });
});

describe('GET /cities/by-slug/:slug', () => {
  it('returns an active city with its districts', async () => {
    const kyiv = await api.send('get', '/cities/by-slug/kyiv');
    expect(kyiv.body).toMatchObject({ slug: 'kyiv', name: { en: 'Kyiv' } });
    expect(kyiv.body.districts).toHaveLength(10);
  });

  it('does not find an unknown or inactive one', async () => {
    const slug = uniqueSlug('inactive');
    await api.db.manager.insert(City, { slug, name: { en: 'A', ua: 'А' }, is_active: false });
    for (const unknown of [slug, 'no-such-city']) {
      expect((await api.send('get', `/cities/by-slug/${unknown}`)).status).toBe(404);
    }
  });
});
