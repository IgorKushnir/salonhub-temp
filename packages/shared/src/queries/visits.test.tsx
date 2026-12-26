import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import {
  useAppointmentQuery,
  useAppointmentsQuery,
  CALENDAR_REFRESH_MS,
  useBusyTimesQuery,
  useCalendarQuery,
  useCreateAppointmentMutation,
  useUpdateAppointmentMutation,
  useUpdateAppointmentStatusMutation,
} from './appointment';
import {
  useClientQuery,
  useClientsQuery,
  useCreateClientMutation,
  useDeleteClientMutation,
  useUpdateClientMutation,
} from './client';
import { queryKeys } from './keys';

const LISTS = {
  visits: queryKeys.appointmentList('b', {}),
  calendar: queryKeys.calendar('b', {}),
  busy: queryKeys.busyTimesOf('b', 'e', '2026-01-06'),
  clients: queryKeys.clientList('b', ''),
};

function setup<T>(
  hook: () => T,
  api: Partial<Record<'get' | 'post' | 'patch' | 'delete', unknown>>,
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={api as unknown as ApiClient}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  for (const key of Object.values(LISTS)) queryClient.setQueryData(key, []);
  const outdated = () =>
    Object.entries(LISTS)
      .filter(([, key]) => queryClient.getQueryState(key)?.isInvalidated)
      .map(([name]) => name);
  return { queryClient, outdated, ...renderHook(hook, { wrapper }) };
}

const page = (n: number) => ({ items: [{ id: `${n}` }], total: 2, page: n, page_size: 1 });
const pages = () =>
  vi.fn((_: string, { params }: { params: { page: number } }) =>
    Promise.resolve(page(params.page)),
  );

describe('lists', () => {
  it('load visits page by page with their filters', async () => {
    const get = pages();
    const filters = { employee_id: ['x', 'y'], sort: 'price-asc' as const };
    const { result } = setup(() => useAppointmentsQuery('b', filters), { get });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    await act(() => result.current.fetchNextPage());
    await waitFor(() => expect(result.current.hasNextPage).toBe(false));
    expect(result.current.data?.pages.flatMap(({ items }) => items)).toHaveLength(2);
    expect(get.mock.calls).toEqual([
      ['/businesses/b/appointments', { params: { ...filters, page: 1 } }],
      ['/businesses/b/appointments', { params: { ...filters, page: 2 } }],
    ]);
  });

  it('search for clients', async () => {
    const get = pages();
    const { result } = setup(() => useClientsQuery('b', 'ann'), { get });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(get).toHaveBeenCalledExactlyOnceWith('/businesses/b/clients', {
      params: { page: 1, search: 'ann' },
    });
  });

  it('do not ask for clients when it is not allowed', () => {
    const get = pages();
    setup(() => useClientsQuery('b', 'x', { enabled: false }), { get });
    expect(get).not.toHaveBeenCalled();
  });
});

describe('one record', () => {
  it.each([
    ['appointments', () => useAppointmentQuery('b', 'x')],
    ['clients', () => useClientQuery('b', 'x')],
  ] as const)('is loaded from /%s', async (path, hook) => {
    const get = vi.fn().mockResolvedValue({ id: 'x' });
    const { result } = setup<{ data: unknown }>(hook, { get });
    await waitFor(() => expect(result.current.data).toEqual({ id: 'x' }));
    expect(get).toHaveBeenCalledExactlyOnceWith(`/businesses/b/${path}/x`);
  });
});

describe('busy times', () => {
  it('are joined for all dates', async () => {
    const get = vi.fn((_: string, { params }: { params: { date: string } }) =>
      Promise.resolve([{ appointment_id: params.date }]),
    );
    const { result } = setup(() => useBusyTimesQuery('b', 'x', ['d1', 'd2']), { get });
    expect(result.current.data).toBeUndefined();
    await waitFor(() =>
      expect(result.current.data).toEqual([{ appointment_id: 'd1' }, { appointment_id: 'd2' }]),
    );
    expect(get).toHaveBeenCalledWith('/businesses/b/employees/x/busy-times', {
      params: { date: 'd1' },
    });
  });

  it('are not asked for without an employee', () => {
    const get = vi.fn();
    setup(() => useBusyTimesQuery('b', '', ['d1']), { get });
    expect(get).not.toHaveBeenCalled();
  });
});

describe('the calendar', () => {
  const dates = { from: '2026-03-02', to: '2026-03-08' };
  afterEach(() => {
    focusManager.setFocused(undefined);
    vi.useRealTimers();
  });

  it('loads all visits of the dates', async () => {
    const get = vi.fn().mockResolvedValue([{ id: 'x' }]);
    const query = { ...dates, employee_id: 'e' };
    const { result } = setup(() => useCalendarQuery('b', query), { get });
    await waitFor(() => expect(result.current.data).toEqual([{ id: 'x' }]));
    expect(get).toHaveBeenCalledExactlyOnceWith('/businesses/b/appointments/calendar', {
      params: query,
    });
  });

  it('loads them again after five minutes, not earlier', async () => {
    vi.useFakeTimers();
    const get = vi.fn().mockResolvedValue([]);
    setup(() => useCalendarQuery('b', dates), { get });
    await act(() => vi.advanceTimersByTimeAsync(CALENDAR_REFRESH_MS - 1000));
    expect(get).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('waits while the page is hidden and loads them at once when the user returns', async () => {
    vi.useFakeTimers();
    const get = vi.fn().mockResolvedValue([]);
    setup(() => useCalendarQuery('b', dates), { get });
    await act(() => vi.advanceTimersByTimeAsync(1000));
    act(() => focusManager.setFocused(false));
    await act(() => vi.advanceTimersByTimeAsync(2 * CALENDAR_REFRESH_MS));
    expect(get).toHaveBeenCalledTimes(1);
    act(() => focusManager.setFocused(true));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('loads them again when the user comes back to a period, however recent it is', async () => {
    let day = dates.from;
    const get = vi.fn().mockResolvedValue([]);
    const { queryClient, rerender } = setup(() => useCalendarQuery('b', { from: day, to: day }), {
      get,
    });
    // As in the web app, where other data is kept for a while without a request.
    queryClient.setDefaultOptions({ queries: { staleTime: 60_000 } });
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    day = dates.to;
    rerender();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    day = dates.from;
    rerender();
    await waitFor(() => expect(get).toHaveBeenCalledTimes(3));
  });

  it('shows nothing of the previous period while the next one loads', async () => {
    let from = dates.from;
    const get = vi.fn().mockResolvedValueOnce([{ id: 'x' }]);
    const { result, rerender } = setup(() => useCalendarQuery('b', { from, to: from }), { get });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    get.mockReturnValue(new Promise(() => {}));
    from = dates.to;
    rerender();
    expect(result.current.data).toBeUndefined();
  });
});

describe('changes of a visit', () => {
  const visit = { id: 'x', status: 'SCHEDULED' };
  it.each([
    ['post', '/businesses/b/appointments', () => useCreateAppointmentMutation('b'), {}, {}],
    ['patch', '/businesses/b/appointments/x', () => useUpdateAppointmentMutation('b', 'x'), {}, {}],
    [
      'patch',
      '/businesses/b/appointments/x/status',
      () => useUpdateAppointmentStatusMutation('b'),
      { id: 'x', status: 'CANCELLED' },
      { status: 'CANCELLED' },
    ],
  ] as const)(
    '%s %s makes everything about visits load again',
    async (method, url, hook, input, body) => {
      const send = vi.fn().mockResolvedValue(visit);
      type Hook = () => { mutateAsync: (input: unknown) => Promise<unknown> };
      const { result, outdated, queryClient } = setup(hook as unknown as Hook, { [method]: send });
      await act(() => result.current.mutateAsync(input));
      expect(send).toHaveBeenCalledExactlyOnceWith(url, body);
      expect(outdated()).toEqual(['visits', 'calendar', 'busy', 'clients']);
      expect(queryClient.getQueryData(queryKeys.appointment('b', 'x'))).toEqual(visit);
    },
  );

  it('that are refused do the same, because somebody else was faster', async () => {
    const post = vi.fn().mockRejectedValue(new Error('taken'));
    const { result, outdated } = setup(() => useCreateAppointmentMutation('b'), { post });
    await act(() => expect(result.current.mutateAsync({} as never)).rejects.toThrow('taken'));
    expect(outdated()).toEqual(['visits', 'calendar', 'busy', 'clients']);
  });
});

describe('changes of a client', () => {
  it('creating makes the lists load again', async () => {
    const post = vi.fn().mockResolvedValue({ id: 'x' });
    const { result, outdated } = setup(() => useCreateClientMutation('b'), { post });
    await act(() => result.current.mutateAsync({ first_name: 'Ira' }));
    expect(post).toHaveBeenCalledExactlyOnceWith('/businesses/b/clients', { first_name: 'Ira' });
    expect(outdated()).toEqual(['clients']);
  });

  it('saving keeps the numbers of visits of the loaded client', async () => {
    const patch = vi.fn().mockResolvedValue({ id: 'x', first_name: 'New' });
    const { result, outdated, queryClient } = setup(() => useUpdateClientMutation('b', 'x'), {
      patch,
    });
    const key = queryKeys.client('b', 'x');
    queryClient.setQueryData(key, { id: 'x', first_name: 'Old', visits: { total: 3 } });
    await act(() => result.current.mutateAsync({ first_name: 'New' }));
    expect(queryClient.getQueryData(key)).toEqual({
      id: 'x',
      first_name: 'New',
      visits: { total: 3 },
    });
    expect(outdated()).toEqual(['visits', 'calendar', 'clients']);
  });

  it('deleting does not ask for the deleted one again', async () => {
    const remove = vi.fn().mockResolvedValue('');
    const get = vi.fn().mockResolvedValue({ id: 'x' });
    const { result, queryClient } = setup(
      () => ({ client: useClientQuery('b', 'x'), remove: useDeleteClientMutation('b', 'x') }),
      { delete: remove, get },
    );
    await waitFor(() => expect(result.current.client.data).toBeDefined());
    await act(() => result.current.remove.mutateAsync());
    expect(remove).toHaveBeenCalledExactlyOnceWith('/businesses/b/clients/x');
    expect(get).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(LISTS.clients)).toBeUndefined();
    expect(queryClient.getQueryState(LISTS.visits)?.isInvalidated).toBe(true);
  });
});
