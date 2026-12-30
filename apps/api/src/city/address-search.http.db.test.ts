import type { AddressQuery, AddressSuggestion } from '@salonhub/shared';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { factories } from '../test/factories';
import { type Api, randomIp, startApi } from '../test/http';
import { AddressSearch } from './address-search';
import type { AddressCity } from './types/address-search.types';

let api: Api;
let token: string;
let url: string;
const make = factories(() => api.db);
beforeAll(async () => {
  api = await startApi();
  token = (await api.register()).tokens.access_token;
  url = `/cities/${(await make.city()).id}/addresses`;
});
afterAll(() => api?.close());

const find = (search: string, options: object = {}) =>
  api.send('get', `${url}?search=${encodeURIComponent(search)}`, { token, ...options });

describe('GET /cities/:id/addresses', () => {
  it('starts without a key and answers 503', async () => {
    const response = await find('Хрещатик 22');
    expect([response.status, response.body.code]).toEqual([503, 'ADDRESS_SEARCH_UNAVAILABLE']);
  });

  it('needs an access token, a city and 3 characters', async () => {
    expect((await find('Хрещатик', { token: undefined })).status).toBe(401);
    expect((await find('Хр')).status).toBe(400);
    const unknown = `/cities/${randomUUID()}/addresses?search=abc`;
    expect((await api.send('get', unknown, { token })).status).toBe(404);
  });

  it('returns what the source finds in the city', async () => {
    const suggestion = {
      address: 'вулиця Хрещатик, 22',
      geo: { lng: 30.52, lat: 50.45 },
      is_exact: true,
    };
    const calls: [AddressQuery, AddressCity][] = [];
    const source = api.app.get(AddressSearch);
    const original = source.find.bind(source);
    source.find = (query, city): Promise<AddressSuggestion[]> => {
      calls.push([query, city]);
      return Promise.resolve([suggestion]);
    };
    try {
      const response = await find(' Хрещатик 22 ');
      expect([response.status, response.body]).toEqual([200, [suggestion]]);
      expect(calls).toMatchObject([[{ search: 'Хрещатик 22' }, { name: { en: 'Name' } }]]);
    } finally {
      source.find = original;
    }
  });

  it('allows 60 searches a minute from one address, and still 10 logins', async () => {
    const ip = randomIp();
    const statuses = await Promise.all(
      Array.from({ length: 61 }, async () => (await find('Хрещатик', { ip })).status),
    );
    expect(statuses.filter((status) => status === 429)).toHaveLength(1);
    const refused = await find('Хрещатик', { ip });
    expect([refused.status, refused.body.code]).toEqual([429, 'TOO_MANY_REQUESTS']);

    const body = { method: 'EMAIL', email: 'nobody@example.com', password: 'password1' };
    const logins = [];
    for (let i = 0; i < 11; i++) logins.push(await api.send('post', '/auth/login', { ip, body }));
    expect(logins.slice(0, 10).map(({ status }) => status)).not.toContain(429);
    expect(logins[10]!.status).toBe(429);
  });
});
