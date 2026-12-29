import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import { useMyFavoritesQuery } from './favorite';
import { useMyReviewsQuery } from './reviews';

describe('the own lists', () => {
  it.each([
    ['/me/favorites', useMyFavoritesQuery],
    ['/me/reviews', useMyReviewsQuery],
  ])('loads %s by pages', async (path, useList) => {
    const get = vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, page_size: 20 });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={new QueryClient()}>
        <ApiProvider client={{ get } as unknown as ApiClient}>{children}</ApiProvider>
      </QueryClientProvider>
    );
    const { result } = renderHook(() => useList(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith(path, { params: { page: 1 } });
    expect(result.current.hasNextPage).toBe(false);
  });
});
