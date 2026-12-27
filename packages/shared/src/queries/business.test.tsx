import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import {
  useBusinessQuery,
  useCreateBusinessMutation,
  useDeleteBusinessMutation,
  useHideBusinessMutation,
  useMyBusinessesQuery,
  useSetLocationMutation,
  useSetWorkingHoursMutation,
  useShowBusinessMutation,
  useUpdateBusinessMutation,
} from './business';
import { useCatalogQuery } from './catalog';
import { queryKeys } from './keys';

const anna = { id: 'a', name: 'Anna', location: null, working_hours: [] };
const page = (items: object[], page = 1, total = items.length) => ({
  items,
  total,
  page,
  page_size: 1,
});

function setup<T>(
  hook: () => T,
  api: Partial<Record<'get' | 'post' | 'put' | 'patch' | 'delete', unknown>>,
  { loaded = true } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={api as unknown as ApiClient}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  if (loaded) {
    queryClient.setQueryData(queryKeys.business('a'), anna);
    queryClient.setQueryData(queryKeys.myBusinesses, {
      pages: [page([anna, { id: 'b' }])],
      pageParams: [1],
    });
  }
  const isStale = () => queryClient.getQueryState(queryKeys.myBusinesses)?.isInvalidated;
  return { queryClient, isStale, ...renderHook(hook, { wrapper }) };
}

describe('business queries', () => {
  it('loads the list page by page', async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce(page([{ id: 'a' }], 1, 2))
      .mockResolvedValueOnce(page([{ id: 'b' }], 2, 2));
    const { result } = setup(useMyBusinessesQuery, { get }, { loaded: false });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await act(() => result.current.fetchNextPage());
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
    expect(get.mock.calls).toEqual([
      ['/businesses/mine', { params: { page: 1 } }],
      ['/businesses/mine', { params: { page: 2 } }],
    ]);
  });

  it('loads one business and the catalog', async () => {
    const get = vi.fn().mockResolvedValue({ id: 'x' });
    const { result } = setup(() => useBusinessQuery('x'), { get });
    await waitFor(() => expect(result.current.data).toEqual({ id: 'x' }));
    expect(get).toHaveBeenCalledWith('/businesses/x');
    const catalog = setup(() => useCatalogQuery('ua'), { get });
    await waitFor(() => expect(catalog.result.current.data).toBeDefined());
    expect(get).toHaveBeenCalledWith('/catalog', { params: { locale: 'ua' } });
  });

  it('remembers a new business', async () => {
    const post = vi.fn().mockResolvedValue({ id: 'n', name: 'New' });
    const { result, queryClient, isStale } = setup(useCreateBusinessMutation, { post });
    const input = { type: 'SALON', name: 'New', slug: 'new', category_id: 'c' } as const;
    await act(() => result.current.mutateAsync(input));
    expect(post).toHaveBeenCalledWith('/businesses', input);
    expect(queryClient.getQueryData(queryKeys.business('n'))).toEqual({
      id: 'n',
      name: 'New',
      my_role: 'OWNER',
      location: null,
      working_hours: [],
      submitted_at: null,
      has_unapproved_changes: false,
      missing_for_review: ['location', 'working_hours', 'active_procedure'],
      latest_decision: null,
    });
    expect(isStale()).toBe(true);
  });

  it('keeps the other sections when one is saved', async () => {
    const patch = vi.fn().mockResolvedValue({ id: 'a', name: 'Olha' });
    const update = setup(() => useUpdateBusinessMutation('a'), { patch });
    await act(() => update.result.current.mutateAsync({ name: 'Olha' }));
    expect(patch).toHaveBeenCalledWith('/businesses/a', { name: 'Olha' });
    expect(update.queryClient.getQueryData(queryKeys.business('a'))).toEqual({
      ...anna,
      name: 'Olha',
    });
    expect(update.isStale()).toBe(true);

    const place = { address: 'Main 1' };
    const putPlace = vi.fn().mockResolvedValue(place);
    const location = setup(() => useSetLocationMutation('a'), { put: putPlace });
    const point = { address: 'Main 1', city_id: 'c', geo: { lng: 30, lat: 50 } };
    await act(() => location.result.current.mutateAsync(point));
    expect(putPlace).toHaveBeenCalledWith('/businesses/a/location', point);
    expect(location.queryClient.getQueryData(queryKeys.business('a'))).toEqual({
      ...anna,
      location: place,
    });

    const week = [{ weekday: 1 }];
    const put = vi.fn().mockResolvedValue(week);
    const hours = setup(() => useSetWorkingHoursMutation('a'), { put });
    await act(() => hours.result.current.mutateAsync({ days: [] }));
    expect(put).toHaveBeenCalledWith('/businesses/a/working-hours', { days: [] });
    expect(hours.queryClient.getQueryData(queryKeys.business('a'))).toEqual({
      ...anna,
      working_hours: week,
    });
  });

  it.each([
    ['hide', useHideBusinessMutation, 'HIDDEN'],
    ['show', useShowBusinessMutation, 'PUBLISHED'],
  ] as const)('remembers the new status: %s', async (action, hook, status) => {
    const post = vi.fn().mockResolvedValue({ ...anna, status });
    const { result, queryClient, isStale } = setup(() => hook('a'), { post });
    await act(() => result.current.mutateAsync());
    expect(post).toHaveBeenCalledExactlyOnceWith(`/businesses/a/${action}`);
    expect(queryClient.getQueryData(queryKeys.business('a'))).toEqual({ ...anna, status });
    expect(isStale()).toBe(true);
  });

  it('keeps the business when hiding is refused, and marks it as outdated', async () => {
    const post = vi.fn().mockRejectedValue(new Error('409'));
    const { result, queryClient } = setup(() => useHideBusinessMutation('a'), { post });
    await act(() => result.current.mutateAsync().catch(() => undefined));
    expect(queryClient.getQueryData(queryKeys.business('a'))).toEqual(anna);
    expect(queryClient.getQueryState(queryKeys.business('a'))?.isInvalidated).toBe(true);
  });

  it('asks again whether a hidden business needs an approval after a change', async () => {
    const patch = vi.fn().mockResolvedValue({ ...anna, name: 'New', status: 'HIDDEN' });
    const { result, queryClient } = setup(() => useUpdateBusinessMutation('a'), { patch });
    await act(() => result.current.mutateAsync({ name: 'New' }));
    expect(queryClient.getQueryState(queryKeys.business('a'))?.isInvalidated).toBe(true);
  });

  it('forgets a deleted business at once', async () => {
    const remove = vi.fn().mockResolvedValue('');
    const { result, queryClient, isStale } = setup(() => useDeleteBusinessMutation('a'), {
      delete: remove,
    });
    await act(() => result.current.mutateAsync());
    expect(remove).toHaveBeenCalledWith('/businesses/a');
    expect(queryClient.getQueryData(queryKeys.business('a'))).toBeUndefined();
    expect(queryClient.getQueryData(queryKeys.myBusinesses)).toMatchObject({
      pages: [{ items: [{ id: 'b' }] }],
    });
    expect(isStale()).toBe(true);
  });

  it('does not ask for a deleted business while its page is still open', async () => {
    const get = vi.fn().mockRejectedValue(new Error('404'));
    const { result, rerender } = setup(
      () => ({ business: useBusinessQuery('a'), remove: useDeleteBusinessMutation('a') }),
      { get, delete: vi.fn().mockResolvedValue('') },
    );
    await waitFor(() => expect(result.current.business.isFetching).toBe(false));
    get.mockClear();
    await act(() => result.current.remove.mutateAsync());
    rerender();
    await act(() => Promise.resolve());
    expect(get).not.toHaveBeenCalledWith('/businesses/a');
  });
});
