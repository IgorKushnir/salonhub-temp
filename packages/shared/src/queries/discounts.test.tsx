import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import { useDiscountsQuery, useSaveDiscountsMutation } from './discounts';
import { queryKeys } from './keys';

const saved = [
  { id: '11111111-1111-4111-8111-111111111111', name: 'New', type: 'PERCENT', size: 20, currency: null, position: 0 },
];

function setup(client: ApiClient) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <ApiProvider client={client}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  return { qc, wrapper };
}

describe('useDiscountsQuery', () => {
  it('fetches the list of the business through the api client', async () => {
    const get = vi.fn().mockResolvedValue(saved);
    const { wrapper } = setup({ get } as unknown as ApiClient);
    const { result } = renderHook(() => useDiscountsQuery('business-1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith('/businesses/business-1/discounts');
    expect(result.current.data).toEqual(saved);
  });
});

describe('useSaveDiscountsMutation', () => {
  it('puts the whole list and stores the answer in the cache', async () => {
    const put = vi.fn().mockResolvedValue(saved);
    const { qc, wrapper } = setup({ put } as unknown as ApiClient);
    const input = { discounts: [{ name: 'New', type: 'PERCENT' as const, size: 20 }] };
    const { result } = renderHook(() => useSaveDiscountsMutation('business-1'), { wrapper });
    await act(async () => {
      await result.current.mutateAsync(input);
    });
    expect(put).toHaveBeenCalledWith('/businesses/business-1/discounts', input);
    expect(qc.getQueryData(queryKeys.discounts('business-1'))).toEqual(saved);
  });
});
