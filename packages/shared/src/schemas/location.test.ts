import { describe, expect, it } from 'vitest';
import { expectValid, ID, ID2, issues } from '../test/helpers';
import {
  BusinessQuerySchema,
  CreateCitySchema,
  CreateDistrictSchema,
  CreateLocationSchema,
  LocationPlacementSchema,
  UpdateLocationSchema,
} from './location';

const location = {
  business_id: ID,
  address: 'Khreshchatyk 1',
  city_id: ID,
  geo: { lng: 30.52, lat: 50.45 },
};

describe('cities and districts', () => {
  it('requires a name in every locale', () => {
    const city = { slug: 'kyiv', name: { en: 'Kyiv', ua: 'Київ' } };
    expectValid(CreateCitySchema, city);
    expect(issues(CreateCitySchema, { ...city, name: { en: 'Kyiv' } })).toEqual(['name.ua']);
    expect(issues(CreateDistrictSchema, city)).toEqual(['city_id']);
  });
});

describe('locations', () => {
  it('validates coordinates', () => {
    expectValid(CreateLocationSchema, location);
    expect(issues(CreateLocationSchema, { ...location, geo: { lng: 30, lat: 120 } })).toEqual([
      'geo.lat',
    ]);
  });

  it('rejects a district of another city', () => {
    const placement = (city_id: string) => ({ city_id: ID, district: { id: ID2, city_id } });
    expectValid(LocationPlacementSchema, placement(ID));
    expect(issues(LocationPlacementSchema, placement(ID2))).toEqual(['district']);
  });

  it('requires the district to be cleared or replaced with the city', () => {
    expect(issues(UpdateLocationSchema, { city_id: ID2 })).toEqual(['district_id']);
    expectValid(UpdateLocationSchema, { city_id: ID2, district_id: null });
    expectValid(UpdateLocationSchema, { address: 'Khreshchatyk 2' });
  });

  it('cannot move to another business', () => {
    expect(UpdateLocationSchema.safeParse({ business_id: ID2 }).success).toBe(false);
  });
});

describe('business search', () => {
  it('coerces query strings and caps page and radius', () => {
    const near = { lng: '30.5', lat: '50.4', radius_m: '3000' };
    expect(BusinessQuerySchema.parse({ city: 'kyiv', near })).toEqual({
      city: 'kyiv',
      near: { lng: 30.5, lat: 50.4, radius_m: 3000 },
      page: 1,
      page_size: 20,
    });
    expect(issues(BusinessQuerySchema, { page_size: 500 })).toEqual(['page_size']);
    expect(issues(BusinessQuerySchema, { near: { ...near, radius_m: 50_001 } })).toEqual([
      'near.radius_m',
    ]);
  });
  it('accepts a district only with a city', () => {
    expect(issues(BusinessQuerySchema, { district: 'center' })).toEqual(['district']);
  });
});
