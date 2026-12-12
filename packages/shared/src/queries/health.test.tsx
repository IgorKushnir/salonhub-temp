import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import { useHealthQuery } from './health';

describe('useHealthQuery', () => {
  it('fetches /health through the api client', async () => {
    const get = vi.fn().mockResolvedValue({ status: 'ok', service: 'api', timestamp: 't' });
    const client = { get } as unknown as ApiClient;
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>
        <ApiProvider client={client}>{children}</ApiProvider>
      </QueryClientProvider>
    );
    const { result } = renderHook(() => useHealthQuery(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith('/health');
    expect(result.current.data?.status).toBe('ok');
  });
});
