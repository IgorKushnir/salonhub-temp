import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BROVARY, KYIV, SLOBOZHANSKE, TERNOPIL } from '../test/geoapify-answers';
import { GeoapifyAddressSearch, toSuggestions } from './geoapify-address-search';
import type { AddressCity } from './types/address-search.types';

const city = (ua: string, lng: number, lat: number): AddressCity => ({
  name: { en: ua, ua },
  region: { en: 'Region', ua: 'Область' },
  center: { lng, lat },
});
const kyiv = city('Київ', 30.5238, 50.45466);
const slobozhanske = city('Слобожанське', 35.68, 49.6);

describe('toSuggestions', () => {
  it('returns the house, but no results without a street', () => {
    expect(toSuggestions(KYIV, 'Хрещатик 22', kyiv)).toEqual([
      { address: 'вулиця Хрещатик, 22', geo: { lng: 30.5230925, lat: 50.4498465 }, is_exact: true },
      { address: 'вулиця Хрещатик, 19-А', geo: expect.anything() as object, is_exact: true },
    ]);
  });

  it('merges equal addresses and marks a street as not exact', () => {
    expect(toSuggestions(BROVARY, 'Героїв Кр', city('Бровари', 30.79, 50.511))).toEqual([
      {
        address: 'вулиця Героїв Крут',
        geo: { lng: 30.7621759, lat: 50.4895231 },
        is_exact: false,
      },
    ]);
  });

  it('drops other places nearby', () => {
    expect(toSuggestions(TERNOPIL, 'Шевченка 20', city('Тернопіль', 25.595, 49.5535))).toEqual([]);
  });

  it('drops a place with the same name in another region', () => {
    const found = toSuggestions(SLOBOZHANSKE, 'Центральна 1', slobozhanske);
    expect(found).toEqual([
      { address: 'Центральна вулиця, 1', geo: { lng: 35.6832005, lat: 49.595754 }, is_exact: true },
    ]);
  });

  it('compares only the name when the city has no center', () => {
    const unknown = { ...slobozhanske, center: null };
    expect(toSuggestions(SLOBOZHANSKE, 'Центральна 1', unknown)).toHaveLength(2);
  });

  it('returns at most 5, with the typed house number first', () => {
    const houses = ['94', '109', '105', '92', '90', '100а', '100'].map((housenumber) => ({
      street: 'вулиця Гоголя',
      housenumber,
      city: 'Київ',
      lon: 30.52,
      lat: 50.45,
    }));
    const found = toSuggestions(houses, 'Гоголя, 100А', kyiv);
    expect(found.map(({ address }) => address.split(', ')[1])).toEqual([
      '100а',
      '94',
      '109',
      '105',
      '92',
    ]);
  });
});

describe('GeoapifyAddressSearch', () => {
  const KEY = 'secret-key';
  const search = (key: string | undefined = KEY) =>
    new GeoapifyAddressSearch({ get: () => key } as unknown as ConfigService);
  const fetchMock = vi.fn<typeof fetch>();
  const warn = vi.fn();
  const refusal = { status: 503, response: { code: 'ADDRESS_SEARCH_UNAVAILABLE' } };

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(warn);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
    warn.mockReset();
  });
  const find = (from = search(), where = kyiv) => from.find({ search: 'Хрещатик 22' }, where);

  it('sends only the text, the city, the language and the key', async () => {
    fetchMock.mockResolvedValue(Response.json({ results: KYIV }));
    expect(await find()).toHaveLength(2);
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.origin + url.pathname).toBe('https://api.geoapify.com/v1/geocode/autocomplete');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      text: 'Хрещатик 22, Київ, Область',
      filter: 'circle:30.5238,50.45466,40000',
      bias: 'proximity:30.5238,50.45466',
      lang: 'uk',
      format: 'json',
      limit: '20',
      apiKey: KEY,
    });
    expect(Object.keys(init)).toEqual(['signal']);
  });

  it('searches the whole country for a city without a center', async () => {
    fetchMock.mockResolvedValue(Response.json({ results: [] }));
    await find(search(), { ...kyiv, region: null, center: null });
    const { searchParams } = fetchMock.mock.calls[0]![0] as URL;
    expect(searchParams.get('text')).toBe('Хрещатик 22, Київ');
    expect(searchParams.get('filter')).toBe('countrycode:ua');
    expect(searchParams.has('bias')).toBe(false);
  });

  it('is unavailable without a key, and sends nothing', async () => {
    await expect(find(search(''))).rejects.toMatchObject(refusal);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['a refusal', () => Promise.resolve(new Response(`bad ${KEY}`, { status: 429 })), 'HTTP 429'],
    ['a network error', () => Promise.reject(new TypeError(`failed ?apiKey=${KEY}`)), 'TypeError'],
    ['an unknown answer', () => Promise.resolve(Response.json({ error: KEY })), 'ZodError'],
    ['an answer that is not JSON', () => Promise.resolve(new Response(KEY)), 'SyntaxError'],
  ])('is unavailable after %s, without showing the key', async (_, answer, logged) => {
    fetchMock.mockImplementation(answer);
    const error = (await find().catch((reason: unknown) => reason)) as { response: object };
    expect(error).toMatchObject(refusal);
    expect(JSON.stringify(error.response)).not.toContain(KEY);
    expect(warn.mock.calls).toEqual([[`No answer: ${logged}`]]);
  });

  it('gives up after 3 seconds', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
    fetchMock.mockImplementation((_, init) => {
      init!.signal!.throwIfAborted();
      return Promise.reject(new Error('The signal is not used'));
    });
    await expect(find()).rejects.toMatchObject(refusal);
    expect(timeout).toHaveBeenCalledWith(3000);
    expect(warn.mock.calls).toEqual([['No answer: AbortError']]);
  });
});
