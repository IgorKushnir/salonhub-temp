import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import { useBusinessSearchQuery, useCitySearchQuery, useHasCategory } from './marketplace';
import { publicQueries, REVIEWS_PAGE_SIZE } from './public';

function setup<T>(hook: () => T, get: ReturnType<typeof vi.fn>) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={{ get } as unknown as ApiClient}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  return { queryClient, wrapper, ...renderHook(hook, { wrapper }) };
}

describe('public queries', () => {
  it('ask the public endpoints and keep the answers when a session ends', async () => {
    const get = vi.fn().mockResolvedValue([]);
    const api = { get } as unknown as ApiClient;
    const queryClient = new QueryClient();
    const definitions = [
      [
        publicQueries.businesses(api, { city: 'kyiv', page: 2 }),
        '/businesses',
        { city: 'kyiv', page: 2 },
      ],
      [publicQueries.business(api, 'anna'), '/businesses/by-slug/anna', undefined],
      [publicQueries.catalog(api, 'ua'), '/catalog', { locale: 'ua' }],
      [publicQueries.city(api, 'kyiv'), '/cities/by-slug/kyiv', undefined],
      [publicQueries.cities(api), '/cities/with-businesses', undefined],
      [publicQueries.citySearch(api, 'ки'), '/cities', { search: 'ки', with_businesses: true }],
      [publicQueries.cityCategories(api, 'kyiv'), '/catalog/with-businesses', { city: 'kyiv' }],
    ] as const;
    for (const [definition, url, params] of definitions) {
      get.mockClear();
      await queryClient.fetchQuery(definition as Parameters<typeof queryClient.fetchQuery>[0]);
      expect(get.mock.calls[0]).toEqual(params ? [url, { params }] : [url]);
      expect(definition.meta).toEqual({ is_public: true });
    }
    get.mockResolvedValue({ items: [], total: 0, page: 1, page_size: 10 });
    await queryClient.fetchInfiniteQuery(publicQueries.reviews(api, 'anna'));
    expect(get).toHaveBeenLastCalledWith('/businesses/by-slug/anna/reviews', {
      params: { page: 1, page_size: REVIEWS_PAGE_SIZE },
    });
    const keys = queryClient.getQueryCache().getAll();
    expect(new Set(keys.map(({ queryHash }) => queryHash)).size).toBe(definitions.length + 1);
  });

  it('cannot leave its path', async () => {
    const get = vi.fn().mockResolvedValue({});
    const api = { get } as unknown as ApiClient;
    await new QueryClient().fetchQuery(publicQueries.city(api, '../me?x=1'));
    expect(get).toHaveBeenCalledWith('/cities/by-slug/..%2Fme%3Fx%3D1');
  });
});

describe('marketplace queries', () => {
  it('loads a filtered list again when its page is opened again', async () => {
    const get = vi.fn().mockResolvedValue({ items: [] });
    const hook = () => useBusinessSearchQuery({ q: 'nails' }, true);
    const { wrapper, unmount } = setup(hook, get);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    unmount();
    renderHook(hook, { wrapper });
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('asks nothing for a list that came with the page', () => {
    const get = vi.fn();
    setup(() => useBusinessSearchQuery({}, false), get);
    expect(get).not.toHaveBeenCalled();
  });

  it('searches only cities with businesses', async () => {
    const get = vi.fn().mockResolvedValue([]);
    setup(() => useCitySearchQuery('Лев'), get);
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('/cities', {
        params: { search: 'Лев', with_businesses: true },
      }),
    );
  });

  it('knows whether a city has a category', async () => {
    const get = vi.fn().mockResolvedValueOnce(['nails']).mockRejectedValue(new Error('x'));
    const { result } = setup(useHasCategory, get);
    await act(async () => {
      expect(await result.current('kyiv', 'nails')).toBe(true);
      expect(await result.current('kyiv', 'massage')).toBe(false);
      expect(await result.current('lviv', 'nails')).toBe(false);
    });
  });
});
