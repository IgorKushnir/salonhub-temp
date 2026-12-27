import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { type ApiClient, ApiError } from '../api';
import { ID } from '../test/helpers';
import { ApiProvider } from './api-provider';
import {
  isTimeTaken,
  useBookMutation,
  useFreeTimesQuery,
  useGuestBookMutation,
  useGuestCodeMutation,
} from './booking';
import { publicQueries } from './public';

const procedure = { slug: 'anna', procedure_id: ID };
const query = { employee_id: ID, from: '2026-01-05', to: '2026-02-01' };
const visit = {
  business_id: ID,
  employee_id: ID,
  procedure_id: ID,
  starts_at: '2026-01-05T08:00:00.000Z',
};
const url = `/businesses/by-slug/anna/procedures/${ID}`;

function setup(api: { get?: unknown; post?: unknown }, asked: typeof query | null = query) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={api as ApiClient}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  const hook = () => ({
    free: useFreeTimesQuery(procedure, asked, { is_live: true }),
    book: useBookMutation(procedure),
    code: useGuestCodeMutation(),
    guest: useGuestBookMutation(procedure),
  });
  return renderHook(hook, { wrapper });
}

describe('booking queries', () => {
  it('ask for the options and the free times of a procedure', async () => {
    const get = vi.fn().mockResolvedValue([]);
    const { queryFn } = publicQueries.booking({ get } as unknown as ApiClient, 'anna', ID);
    await (queryFn as () => Promise<unknown>)();
    expect(get).toHaveBeenCalledWith(`${url}/booking`);
    const { result } = setup({ get });
    await waitFor(() => expect(result.current.free.data).toEqual([]));
    expect(get).toHaveBeenLastCalledWith(`${url}/free-times`, { params: query });
  });

  it('ask nothing without an employee', () => {
    const get = vi.fn();
    setup({ get }, null);
    expect(get).not.toHaveBeenCalled();
  });

  it('send bookings and codes', async () => {
    const post = vi.fn().mockResolvedValue({ id: ID });
    const { result } = setup({ get: vi.fn().mockResolvedValue([]), post });
    const guest = { ...visit, first_name: 'Iryna', phone: '+380501234567', code: '123456' };
    await act(() => result.current.book.mutateAsync(visit));
    expect(post).toHaveBeenLastCalledWith('/bookings', visit);
    await act(() => result.current.code.mutateAsync({ phone: guest.phone, locale: 'ua' }));
    expect(post).toHaveBeenLastCalledWith('/bookings/guest/code', {
      phone: guest.phone,
      locale: 'ua',
    });
    await act(() => result.current.guest.mutateAsync(guest));
    expect(post).toHaveBeenLastCalledWith('/bookings/guest', guest);
  });

  it.each([
    [409, 'TIME_NOT_AVAILABLE', true],
    [409, 'OVERLAP_CONFLICT', true],
    [409, 'BOOKING_LIMIT_REACHED', false],
    // The visit may exist, and its own time would look like taken by somebody else.
    [null, 'ERR_NETWORK', false],
  ])('load the free times again after %s %s: %s', async (status, code, again) => {
    const error = new ApiError('x', { status, code });
    expect(isTimeTaken(error)).toBe(again);
    const get = vi.fn().mockResolvedValue([]);
    const { result } = setup({ get, post: vi.fn().mockRejectedValue(error) });
    await waitFor(() => expect(result.current.free.isSuccess).toBe(true));
    for (const mutation of ['book', 'guest'] as const) {
      get.mockClear();
      await act(() => result.current[mutation].mutateAsync(visit as never).catch(() => undefined));
      expect(get).toHaveBeenCalledTimes(again ? 1 : 0);
    }
  });
});
