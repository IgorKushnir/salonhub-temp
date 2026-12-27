import { ApiError } from '@salonhub/shared/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cards, categories, kyivWithDistricts, pageOf } from '@/test/market';
import { loadResults } from './results';
import { serverApi } from './server-api';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));
// Outside a request React does not share anything, so every load asks the API.
const get = vi.spyOn(serverApi, 'get');

type Answers = Record<string, unknown>;
const answers: Answers = {
  '/catalog': categories,
  '/catalog/with-businesses': ['nails'],
  '/cities/by-slug/kyiv': kyivWithDistricts,
  '/businesses': pageOf(cards(2)),
};
const answer = (changes: Answers = {}) =>
  get.mockImplementation((url) => {
    const found = { ...answers, ...changes }[url];
    return found instanceof Error || found === undefined
      ? Promise.reject(found ?? new ApiError('x', { status: 404 }))
      : Promise.resolve(found);
  });
const failure = new ApiError('x', { status: 500 });

describe('loadResults', () => {
  beforeEach(() => void get.mockReset());

  it('loads the list for the place and category of the address', async () => {
    answer();
    const results = await loadResults('en', { city: 'kyiv', category: 'nails' });
    expect(results).toMatchObject({ city: { slug: 'kyiv' }, category: { slug: 'nails' } });
    expect(results.list.items).toHaveLength(2);
    // Only those with businesses in the city.
    expect(results.categories.map(({ slug }) => slug)).toEqual(['nails']);
    expect(get).toHaveBeenCalledWith('/businesses', {
      params: { city: 'kyiv', category: 'nails', page_size: 24 },
    });
  });

  it('offers every category for the whole country', async () => {
    answer();
    const { categories: offered } = await loadResults('en', {});
    expect(offered.map(({ slug }) => slug)).toEqual(['nails', 'massage']);
    expect(get).not.toHaveBeenCalledWith('/catalog/with-businesses', expect.anything());
  });

  it.each([
    ['an unknown city', { city: 'nowhere' }, {}],
    ['an unknown category', { category: 'unknown' }, {}],
    ['a text that is no address', { city: '%D0%BA' }, {}],
    ['a city without businesses', { city: 'kyiv' }, { '/businesses': pageOf([]) }],
    [
      'a category without businesses in a city',
      { city: 'kyiv', category: 'massage' },
      { '/businesses': pageOf([]) },
    ],
  ])('has no page for %s', async (_, place, changes) => {
    answer(changes);
    await expect(loadResults('en', place)).rejects.toThrow('NOT_FOUND');
  });

  it.each([{}, { category: 'massage' }])(
    'keeps the empty page of all Ukraine: %o',
    async (place) => {
      answer({ '/businesses': pageOf([]) });
      expect((await loadResults('en', place)).list.total).toBe(0);
    },
  );

  it.each(['/catalog', '/catalog/with-businesses', '/cities/by-slug/kyiv', '/businesses'])(
    'never takes a failure of %s for an empty place',
    async (url) => {
      answer({ [url]: failure });
      await expect(loadResults('en', { city: 'kyiv' })).rejects.toBe(failure);
    },
  );
});
