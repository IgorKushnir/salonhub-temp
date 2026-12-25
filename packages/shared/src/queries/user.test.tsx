import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import { queryKeys } from './keys';
import { useLoginMutation, useLogoutMutation, useProviderLoginMutation } from './session';
import { useDeleteMeMutation, useMeQuery, useRegisterMutation, useUpdateMeMutation } from './user';

const user = { id: '1', first_name: 'Anna' };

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
  return { queryClient, ...renderHook(hook, { wrapper }) };
}

describe('user queries', () => {
  it('loads the own profile', async () => {
    const get = vi.fn().mockResolvedValue(user);
    const { result } = setup(useMeQuery, { get });
    await waitFor(() => expect(result.current.data).toEqual(user));
    expect(get).toHaveBeenCalledWith('/users/me');
  });

  it.each([
    ['/users', useRegisterMutation as unknown as typeof useLoginMutation],
    ['/auth/login', useLoginMutation],
    ['/auth/provider', useProviderLoginMutation as unknown as typeof useLoginMutation],
  ])('posts to %s and remembers the profile', async (url, hook) => {
    const post = vi.fn().mockResolvedValue({ user, tokens: {} });
    const { result, queryClient } = setup(hook, { post });
    const input = { any: 'input' } as never;
    await act(() => result.current.mutateAsync(input));
    expect(post).toHaveBeenCalledWith(url, input);
    expect(queryClient.getQueryData(queryKeys.me)).toEqual(user);
  });

  it('updates the profile in the cache', async () => {
    const patch = vi.fn().mockResolvedValue({ ...user, first_name: 'Olha' });
    const { result, queryClient } = setup(useUpdateMeMutation, { patch });
    await act(() => result.current.mutateAsync({ first_name: 'Olha' }));
    expect(patch).toHaveBeenCalledWith('/users/me', { first_name: 'Olha' });
    expect(queryClient.getQueryData(queryKeys.me)).toMatchObject({ first_name: 'Olha' });
  });

  it('logs out and deletes the account', async () => {
    const post = vi.fn().mockResolvedValue('');
    const logout = setup(useLogoutMutation, { post });
    await act(() => logout.result.current.mutateAsync());
    expect(post).toHaveBeenCalledWith('/auth/logout');
    const remove = vi.fn().mockResolvedValue('');
    const deletion = setup(useDeleteMeMutation, { delete: remove });
    await act(() => deletion.result.current.mutateAsync());
    expect(remove).toHaveBeenCalledWith('/users/me');
  });
});
