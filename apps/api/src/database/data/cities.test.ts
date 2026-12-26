import { CreateCitySchema } from '@salonhub/shared';
import { describe, expect, it } from 'vitest';
import cities from './cities.json';

const repeated = (values: string[]) => values.filter((value, i) => values.indexOf(value) !== i);

describe('cities.json', () => {
  it('has every city and settlement of the register edition of 2026-07-07', () => {
    // 2 `K` + 461 `M` + 1979 `X`.
    expect(cities).toHaveLength(2442);
  });

  it('has valid, unique rows', () => {
    for (const city of cities) {
      expect(CreateCitySchema.safeParse(city).success, city.slug).toBe(true);
    }
    expect(repeated(cities.map((city) => city.katottg_code))).toEqual([]);
    expect(repeated(cities.map((city) => city.slug))).toEqual([]);
    expect(repeated(cities.map((city) => `${city.name.ua}, ${city.region.ua}`))).toEqual([]);
    expect(repeated(cities.map((city) => `${city.name.en}, ${city.region.en}`))).toEqual([]);
  });

  it('keeps the slugs of the first five cities', () => {
    const slugs = cities.map((city) => city.slug);
    expect(slugs).toEqual(
      expect.arrayContaining(['kyiv', 'lviv', 'odesa', 'kharkiv', 'dnipro', 'brovary']),
    );
  });

  it('has a center inside Ukraine for every place', () => {
    for (const { slug, center } of cities) {
      expect(center, slug).not.toBeNull();
      expect(center.lng > 22.1 && center.lng < 40.3, slug).toBe(true);
      expect(center.lat > 44.3 && center.lat < 52.4, slug).toBe(true);
    }
  });
});
