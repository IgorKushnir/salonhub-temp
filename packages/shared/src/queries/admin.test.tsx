import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, type ApiClient } from '../api';
import {
  useCreateAdminInviteMutation,
  useDecideBusinessMutation,
  useDecideSuggestionMutation,
} from './admin';
import { ApiProvider } from './api-provider';
import {
  useSetLocationMutation,
  useSetWorkingHoursMutation,
  useSubmitBusinessMutation,
} from './business';
import { queryKeys } from './keys';
import { useCreateProcedureMutation, useDeleteProcedureMutation } from './procedure';

function setup<T>(hook: () => T, api: Partial<Record<'post' | 'put' | 'delete', unknown>>) {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={api as unknown as ApiClient}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  const list = (...ids: string[]) => ({
    pages: [{ items: ids.map((id) => ({ id })), total: 5, page: 1, page_size: 20 }],
    pageParams: [1],
  });
  queryClient.setQueryData(queryKeys.adminBusinesses, list('a', 'b'));
  queryClient.setQueryData(queryKeys.adminSuggestions, list('s', 't'));
  queryClient.setQueryData(queryKeys.adminBusiness('a'), { id: 'a', status: 'PENDING_REVIEW' });
  queryClient.setQueryData(queryKeys.catalog('en'), []);
  queryClient.setQueryData(queryKeys.myBusinesses, list('a'));
  queryClient.setQueryData(queryKeys.business('a'), {
    id: 'a',
    missing_for_review: ['location', 'working_hours', 'active_procedure'],
  });
  const stale = (key: readonly string[]) => queryClient.getQueryState(key)?.isInvalidated;
  return { queryClient, stale, ...renderHook(hook, { wrapper }) };
}
const refused = new ApiError('x', { status: 409, code: 'BUSINESS_CHANGED' });

describe('decision about a business', () => {
  const decision = { action: 'APPROVE', updated_at: '2026-01-05T09:00:00.000Z' } as const;

  it('stores the answer and takes the business out of the list', async () => {
    const post = vi.fn().mockResolvedValue({ id: 'a', status: 'PUBLISHED' });
    const { queryClient, stale, result } = setup(() => useDecideBusinessMutation('a'), { post });
    await act(() => result.current.mutateAsync(decision));
    expect(queryClient.getQueryData(queryKeys.adminBusiness('a'))).toMatchObject({
      status: 'PUBLISHED',
    });
    expect(queryClient.getQueryData(queryKeys.adminBusinesses)).toMatchObject({
      pages: [{ items: [{ id: 'b' }], total: 4 }],
    });
    expect(stale(queryKeys.adminBusinesses)).toBe(true);
    expect(stale(queryKeys.business('a'))).toBe(true);
  });

  it.each([
    ['loads the business again when it is refused', refused, true],
    ['keeps the page when there was no answer', new ApiError('Network Error'), false],
  ])('%s', async (_, error, reloads) => {
    const post = vi.fn().mockRejectedValue(error);
    const { stale, result } = setup(() => useDecideBusinessMutation('a'), { post });
    await act(() => result.current.mutateAsync(decision).catch(() => undefined));
    expect(stale(queryKeys.adminBusiness('a'))).toBe(reloads);
  });
});

it('takes an answered suggestion out of the list and loads the catalog again', async () => {
  const post = vi.fn().mockResolvedValue('');
  const { queryClient, stale, result } = setup(useDecideSuggestionMutation, { post });
  const decision = { action: 'REJECT', reason: 'No' } as const;
  await act(() => result.current.mutateAsync({ id: 's', decision }));
  expect(queryClient.getQueryData(queryKeys.adminSuggestions)).toMatchObject({
    pages: [{ items: [{ id: 't' }], total: 4 }],
  });
  expect(stale(queryKeys.catalog('en'))).toBe(true);
});

it('replaces an earlier invite for the same email and does not store the token', async () => {
  const invite = {
    id: '9e5a7c91-3b4f-4a6c-8d85-0f1e2a3b4c0d',
    email: 'new@example.com',
    status: 'PENDING',
    expires_at: '2026-01-07T08:00:00.000Z',
    created_at: '2026-01-05T08:00:00.000Z',
  };
  const post = vi.fn().mockResolvedValue({ ...invite, token: 'a'.repeat(43) });
  const { queryClient, result } = setup(useCreateAdminInviteMutation, { post });
  queryClient.setQueryData(queryKeys.adminInvites, [{ ...invite, id: 'old' }]);
  await act(() => result.current.mutateAsync({ email: 'new@example.com' }));
  expect(queryClient.getQueryData(queryKeys.adminInvites)).toEqual([invite]);
});

describe('what is missing for the approval', () => {
  it('is up to date after a location, working hours and a procedure were saved', async () => {
    const put = vi.fn().mockResolvedValue({});
    const post = vi.fn().mockResolvedValue({ id: 'p' });
    const { queryClient, stale, result } = setup(
      () => ({
        location: useSetLocationMutation('a'),
        hours: useSetWorkingHoursMutation('a'),
        procedure: useCreateProcedureMutation('a'),
      }),
      { put, post },
    );
    const missing = () => queryClient.getQueryData(queryKeys.business('a'));
    await act(() => result.current.location.mutateAsync({} as never));
    expect(missing()).toMatchObject({ missing_for_review: ['working_hours', 'active_procedure'] });
    await act(() => result.current.hours.mutateAsync({} as never));
    expect(missing()).toMatchObject({ missing_for_review: ['active_procedure'] });
    expect(stale(queryKeys.business('a'))).toBe(false);
    await act(() => result.current.procedure.mutateAsync({} as never));
    expect(stale(queryKeys.business('a'))).toBe(true);
  });

  it('is loaded again after a procedure was deleted', async () => {
    const { stale, result } = setup(() => useDeleteProcedureMutation('a', 'p'), {
      delete: vi.fn().mockResolvedValue(''),
    });
    await act(() => result.current.mutateAsync());
    expect(stale(queryKeys.business('a'))).toBe(true);
  });
});

it('stores a sent business and lets the list load again', async () => {
  const post = vi.fn().mockResolvedValue({ id: 'a', status: 'PENDING_REVIEW' });
  const { queryClient, stale, result } = setup(() => useSubmitBusinessMutation('a'), { post });
  await act(() => result.current.mutateAsync());
  expect(queryClient.getQueryData(queryKeys.business('a'))).toMatchObject({
    status: 'PENDING_REVIEW',
  });
  expect(stale(queryKeys.myBusinesses)).toBe(true);
});

it('is not part of the queries that every page loads', async () => {
  const everyPage = Object.keys(await import('./index'));
  expect(everyPage).toContain('useMeQuery');
  expect(everyPage.filter((name) => name.includes('Admin') || name.includes('Decide'))).toEqual([]);
});
