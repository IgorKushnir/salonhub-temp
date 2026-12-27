import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import { useFavoriteQuery, useSetFavoriteMutation } from './favorite';
import { queryKeys } from './keys';

function setup(api: object, enabled = true) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={api as ApiClient}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  const hook = () => ({ state: useFavoriteQuery('b', enabled), set: useSetFavoriteMutation('b') });
  return { queryClient, ...renderHook(hook, { wrapper }) };
}

describe('favorite', () => {
  it('saves and removes at once, before the API answers', async () => {
    let answer = () => {};
    const slow = vi.fn(() => new Promise<void>((resolve) => (answer = resolve)));
    const get = vi.fn().mockResolvedValue({ is_favorite: false });
    const { result } = setup({ get, put: slow, delete: slow });
    await waitFor(() => expect(result.current.state.data).toEqual({ is_favorite: false }));
    expect(get).toHaveBeenCalledWith('/favorites/b');
    for (const is_favorite of [true, false]) {
      act(() => result.current.set.mutate(is_favorite));
      await waitFor(() => expect(result.current.state.data).toEqual({ is_favorite }));
      expect(slow).toHaveBeenLastCalledWith('/favorites/b');
      expect(result.current.set.isPending).toBe(true);
      await act(async () => answer());
      await waitFor(() => expect(result.current.set.isPending).toBe(false));
      expect(result.current.state.data).toEqual({ is_favorite });
    }
  });

  it('returns to the earlier state after a failure', async () => {
    const get = vi.fn().mockResolvedValue({ is_favorite: true });
    const { result } = setup({ get, delete: vi.fn().mockRejectedValue(new Error('x')) });
    await waitFor(() => expect(result.current.state.isSuccess).toBe(true));
    await act(() => result.current.set.mutateAsync(false).catch(() => undefined));
    expect(result.current.state.data).toEqual({ is_favorite: true });
    await waitFor(() => expect(result.current.set.isError).toBe(true));
  });

  it('asks nothing for a visitor and is private data', () => {
    const get = vi.fn();
    const { queryClient } = setup({ get }, false);
    expect(get).not.toHaveBeenCalled();
    const query = queryClient.getQueryCache().find({ queryKey: queryKeys.favorite('b') });
    expect(query?.meta?.is_public).toBeUndefined();
  });
});
