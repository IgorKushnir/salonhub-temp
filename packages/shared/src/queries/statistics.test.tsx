import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import { queryKeys } from './keys';
import { useStatisticsQuery } from './statistics';

describe('useStatisticsQuery', () => {
  it('asks for the period and employee, under the key of the visits', async () => {
    const get = vi.fn().mockResolvedValue({ revenue: 0 });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>
        <ApiProvider client={{ get } as unknown as ApiClient}>{children}</ApiProvider>
      </QueryClientProvider>
    );
    const query = { view: 'week' as const, date: '2026-03-02', employee_id: 'employee-1' };
    const { result } = renderHook(() => useStatisticsQuery('business-1', query), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith('/businesses/business-1/statistics', { params: query });
    expect(qc.getQueryCache().findAll({ queryKey: queryKeys.appointments('business-1') })).toHaveLength(1);
  });
});
