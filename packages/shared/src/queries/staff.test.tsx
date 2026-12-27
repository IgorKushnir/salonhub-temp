import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import { useWorkingBusinessesQuery } from './business';
import {
  useCatalogSuggestionsQuery,
  useCreateCatalogSuggestionMutation,
} from './catalog-suggestion';
import {
  useCreateEmployeeMutation,
  useDeleteEmployeeMutation,
  useEmployeeQuery,
  useEmployeesQuery,
  useUpdateEmployeeMutation,
} from './employee';
import {
  useAcceptInviteMutation,
  useCreateInviteMutation,
  useInvitePreviewQuery,
  useRevokeInviteMutation,
} from './invite';
import { queryKeys } from './keys';
import {
  useCreateProcedureMutation,
  useDeleteProcedureMutation,
  useProcedureQuery,
  useProceduresQuery,
  useUpdateProcedureMutation,
} from './procedure';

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
  const lists = [queryKeys.procedures('b'), queryKeys.employees('b')];
  for (const key of lists) {
    queryClient.setQueryData(key, [
      { id: 'x', name: 'Old' },
      { id: 'y', name: 'Other' },
    ]);
  }
  const stale = (key: readonly unknown[]) => queryClient.getQueryState(key)?.isInvalidated;
  return { queryClient, lists, stale, ...renderHook(hook, { wrapper }) };
}

describe.each([
  {
    path: 'procedures',
    key: queryKeys.procedure('b', 'x'),
    list: queryKeys.procedures('b'),
    useList: useProceduresQuery,
    useOne: useProcedureQuery,
    useCreate: useCreateProcedureMutation,
    useUpdate: useUpdateProcedureMutation,
    useDelete: useDeleteProcedureMutation,
  },
  {
    path: 'employees',
    key: queryKeys.employee('b', 'x'),
    list: queryKeys.employees('b'),
    useList: useEmployeesQuery,
    useOne: useEmployeeQuery,
    useCreate: useCreateEmployeeMutation,
    useUpdate: useUpdateEmployeeMutation,
    useDelete: useDeleteEmployeeMutation,
  },
])('$path', ({ path, key, list, useList, useOne, useCreate, useUpdate, useDelete }) => {
  it('loads the list and one record', async () => {
    const get = vi.fn().mockResolvedValue([]);
    setup(() => useList('b'), { get });
    await waitFor(() => expect(get).toHaveBeenCalledWith(`/businesses/b/${path}`));
    setup(() => useOne('b', 'x'), { get });
    await waitFor(() => expect(get).toHaveBeenCalledWith(`/businesses/b/${path}/x`));
  });

  it('does not start a form with values of an earlier visit', async () => {
    const get = vi.fn().mockResolvedValue({ id: 'x' });
    const { queryClient, unmount, result } = setup(() => useOne('b', 'x'), { get });
    await waitFor(() => expect(result.current.data).toBeDefined());
    unmount();
    await waitFor(() => expect(queryClient.getQueryData(key)).toBeUndefined());
  });

  it('refreshes both lists after creating', async () => {
    const post = vi.fn().mockResolvedValue({ id: 'n' });
    const { result, lists, stale } = setup(() => useCreate('b'), { post });
    await act(async () => void (await result.current.mutateAsync({ name: 'New' } as never)));
    expect(post).toHaveBeenCalledWith(`/businesses/b/${path}`, { name: 'New' });
    expect(lists.map(stale)).toEqual([true, true]);
  });

  it('loads the visits again after a change, because they show the name', async () => {
    const patch = vi.fn().mockResolvedValue({ id: 'x', name: 'New' });
    const { result, stale, queryClient } = setup(() => useUpdate('b', 'x'), { patch });
    const visits = queryKeys.appointmentList('b', {});
    queryClient.setQueryData(visits, []);
    await act(async () => void (await result.current.mutateAsync({ name: 'New' } as never)));
    expect(stale(visits)).toBe(true);
  });

  it('shows the saved record at once and refreshes both lists', async () => {
    const saved = { id: 'x', name: 'New' };
    const patch = vi.fn().mockResolvedValue(saved);
    const { result, lists, stale, queryClient } = setup(() => useUpdate('b', 'x'), { patch });
    await act(async () => void (await result.current.mutateAsync({ name: 'New' } as never)));
    expect(patch).toHaveBeenCalledWith(`/businesses/b/${path}/x`, { name: 'New' });
    expect(queryClient.getQueryData(key)).toEqual(saved);
    expect(queryClient.getQueryData(list)).toEqual([saved, { id: 'y', name: 'Other' }]);
    expect(lists.map(stale)).toEqual([true, true]);
  });

  it('takes a deleted record out of the list and does not ask for it again', async () => {
    const get = vi.fn().mockResolvedValue({ id: 'x' });
    const remove = vi.fn().mockResolvedValue('');
    const { result, lists, stale, queryClient } = setup(
      () => ({ one: useOne('b', 'x'), remove: useDelete('b', 'x') }),
      { get, delete: remove },
    );
    await waitFor(() => expect(result.current.one.data).toBeDefined());
    get.mockClear();
    await act(() => result.current.remove.mutateAsync());
    expect(remove).toHaveBeenCalledWith(`/businesses/b/${path}/x`);
    expect(queryClient.getQueryData(list)).toEqual([{ id: 'y', name: 'Other' }]);
    expect(lists.map(stale)).toEqual([true, true]);
    expect(get).not.toHaveBeenCalled();
  });

  it('keeps the list when deleting fails', async () => {
    const { result, queryClient } = setup(() => useDelete('b', 'x'), {
      delete: vi.fn().mockRejectedValue(new Error('x')),
    });
    await act(() => result.current.mutateAsync().catch(() => {}));
    expect(queryClient.getQueryData(list)).toHaveLength(2);
  });
});

describe('catalog suggestions', () => {
  it('loads them, and again after a new one', async () => {
    const get = vi.fn().mockResolvedValue([]);
    const post = vi.fn().mockResolvedValue({ id: 's' });
    const { result } = setup(
      () => ({
        list: useCatalogSuggestionsQuery('b'),
        create: useCreateCatalogSuggestionMutation('b'),
      }),
      { get, post },
    );
    await waitFor(() => expect(result.current.list.data).toEqual([]));
    const input = { kind: 'CATEGORY', name: 'Zoo' } as const;
    await act(() => result.current.create.mutateAsync(input));
    expect(post).toHaveBeenCalledWith('/businesses/b/catalog-suggestions', input);
    expect(get.mock.calls).toEqual(Array(2).fill(['/businesses/b/catalog-suggestions']));
  });
});

describe('invites', () => {
  const invite = {
    id: '3f2b8c1e-5d47-4a9b-8c6d-1e2f3a4b5c6d',
    employee_id: '7c3e5a79-1f2d-4e4a-8b63-8d9c0e1f2a3b',
    email: 'olha@example.com',
    status: 'PENDING',
    expires_at: '2026-02-01T00:00:00.000Z',
    created_at: '2026-01-25T00:00:00.000Z',
  };
  const key = queryKeys.employee('b', 'x');

  it('never keeps the token', async () => {
    const created = { ...invite, token: 'secret'.repeat(8) };
    const post = vi.fn().mockResolvedValue(created);
    const { result, queryClient, stale } = setup(() => useCreateInviteMutation('b', 'x'), { post });
    queryClient.setQueryData(key, { id: 'x', invite: null });
    await act(async () => expect(await result.current.mutateAsync()).toEqual(created));
    expect(post).toHaveBeenCalledWith('/businesses/b/employees/x/invite');
    expect(queryClient.getQueryData(key)).toEqual({ id: 'x', invite });
    expect(stale(queryKeys.employees('b'))).toBe(true);
  });

  it('revokes, and loads the employee again after a refusal', async () => {
    const remove = vi.fn().mockResolvedValue('');
    const { result, queryClient, stale } = setup(() => useRevokeInviteMutation('b', 'x'), {
      delete: remove,
    });
    queryClient.setQueryData(key, { id: 'x', invite });
    await act(() => result.current.mutateAsync());
    expect(remove).toHaveBeenCalledWith('/businesses/b/employees/x/invite');
    expect(queryClient.getQueryData(key)).toMatchObject({ invite: { status: 'REVOKED' } });
    queryClient.setQueryData(key, { id: 'x', invite });
    expect(stale(key)).toBe(false);
    remove.mockRejectedValue(new Error('404'));
    await act(() => result.current.mutateAsync().catch(() => {}));
    expect(stale(key)).toBe(true);
  });

  it('previews and accepts without the token in an address', async () => {
    const post = vi
      .fn()
      .mockResolvedValue({ business_name: 'Anna', role: 'MANAGER', email: 'olha@example.com' });
    const preview = setup(() => useInvitePreviewQuery('t'), { post });
    await waitFor(() => expect(preview.result.current.data).toBeDefined());
    expect(post).toHaveBeenCalledWith('/invites/preview', { token: 't' });

    post.mockResolvedValue({ business_id: 'b' });
    const { result, queryClient, stale } = setup(useAcceptInviteMutation, { post });
    const lists = [queryKeys.workingBusinesses, queryKeys.myBusinesses, queryKeys.business('b')];
    for (const list of lists) queryClient.setQueryData(list, []);
    await act(() => result.current.mutateAsync('t'));
    expect(post).toHaveBeenCalledWith('/invites/accept', { token: 't' });
    expect(lists.map(stale)).toEqual([true, true, true]);
  });

  it('loads the businesses where the user works', async () => {
    const get = vi.fn().mockResolvedValue([]);
    const { result } = setup(useWorkingBusinessesQuery, { get });
    await waitFor(() => expect(result.current.data).toEqual([]));
    expect(get).toHaveBeenCalledWith('/businesses/working');
  });
});

describe.each([
  ['procedures', queryKeys.procedures('b'), useCreateProcedureMutation],
  ['employees', queryKeys.employees('b'), useCreateEmployeeMutation],
] as const)('a new record of %s', (_, list, useCreate) => {
  it('is in the loaded list at once, before that is loaded again', async () => {
    const api = { post: vi.fn().mockResolvedValue({ id: 'new' }) };
    const { result, queryClient } = setup(() => useCreate('b'), api);
    await act(async () => void (await result.current.mutateAsync({} as never)));
    const ids = queryClient.getQueryData<{ id: string }[]>(list)?.map(({ id }) => id);
    expect(ids).toEqual(['x', 'y', 'new']);
  });
});
