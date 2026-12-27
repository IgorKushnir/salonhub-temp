import { describe, expect, it } from 'vitest';
import { expectValid, ID, ID2, issues } from '../test/helpers';
import {
  LocationFormSchema,
  AddressQuerySchema,
  BusinessQuerySchema,
  CreateCitySchema,
  CreateDistrictSchema,
  LocationPlacementSchema,
  SetLocationSchema,
} from './location';

const location = {
  address: 'Khreshchatyk 1',
  city_id: ID,
  geo: { lng: 30.52, lat: 50.45 },
};

describe('location form', () => {
  const id = '3f2b8c1e-5d47-4a9b-8c6d-1e2f3a4b5c6d';
  const form = {
    city_id: id,
    district_id: null,
    address: ' Main 1 ',
    geo: { lng: 30.52, lat: 50.45 },
    directions_note: ' ',
  };

  it('gives a location the API accepts', () => {
    const saved = LocationFormSchema.parse(form);
    expect(saved).toEqual({ ...form, address: 'Main 1', directions_note: null });
    expect(SetLocationSchema.parse(saved)).toEqual({ ...saved, place_id: null });
  });

  it('names every missing value', () => {
    const empty = { ...form, city_id: '', address: '', geo: null };
    const { error } = LocationFormSchema.safeParse(empty);
    expect(error?.issues.map(({ path }) => path[0])).toEqual(['city_id', 'address', 'geo']);
  });
});

describe('address search', () => {
  it('takes 3 to 200 characters without the spaces around them', () => {
    const accepts = (search: string) => AddressQuerySchema.safeParse({ search }).success;
    expect(['Хр', ' Хр ', '', 'а'.repeat(201)].map(accepts)).toEqual([false, false, false, false]);
    expect(['Хре', 'а'.repeat(200)].map(accepts)).toEqual([true, true]);
    expect(AddressQuerySchema.parse({ search: ' Хрещатик 22 ' })).toEqual({
      search: 'Хрещатик 22',
    });
  });
});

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
    expectValid(SetLocationSchema, location);
    expect(issues(SetLocationSchema, { ...location, geo: { lng: 30, lat: 120 } })).toEqual([
      'geo.lat',
    ]);
  });

  it('rejects a district of another city', () => {
    const placement = (city_id: string) => ({ city_id: ID, district: { id: ID2, city_id } });
    expectValid(LocationPlacementSchema, placement(ID));
    expect(issues(LocationPlacementSchema, placement(ID2))).toEqual(['district']);
  });

  it('clears optional values that are not sent', () => {
    expect(SetLocationSchema.parse(location)).toEqual({
      ...location,
      district_id: null,
      place_id: null,
      directions_note: null,
    });
  });

  it('cannot move to another business', () => {
    expect(SetLocationSchema.safeParse({ ...location, business_id: ID2 }).success).toBe(false);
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
      sort: 'popular',
    });
    expect(issues(BusinessQuerySchema, { page_size: 500 })).toEqual(['page_size']);
    expect(issues(BusinessQuerySchema, { q: ' a ' })).toEqual(['q']);
    expect(issues(BusinessQuerySchema, { q: 'a'.repeat(101) })).toEqual(['q']);
    expect(issues(BusinessQuerySchema, { sort: 'cheap' })).toEqual(['sort']);
    expect(issues(BusinessQuerySchema, { near: { ...near, radius_m: 50_001 } })).toEqual([
      'near.radius_m',
    ]);
  });
  it('accepts a district only with a city', () => {
    expect(issues(BusinessQuerySchema, { district: 'center' })).toEqual(['district']);
  });
});
