import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import { useReminderChannelsQuery, useReminderSettingsQuery } from './reminders';

const wrap = (client: ApiClient) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <ApiProvider client={client}>{children}</ApiProvider>
    </QueryClientProvider>
  );
};

describe('reminder queries', () => {
  it('loads the settings of the business', async () => {
    const saved = { offsets: [240], channels: ['SMS'], copy_to_roles: [] };
    const get = vi.fn().mockResolvedValue(saved);
    const { result } = renderHook(() => useReminderSettingsQuery('b1'), {
      wrapper: wrap({ get } as unknown as ApiClient),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith('/businesses/b1/reminder-settings');
    expect(result.current.data).toEqual(saved);
  });

  it('loads the channels that have a provider', async () => {
    const get = vi.fn().mockResolvedValue(['SMS']);
    const { result } = renderHook(() => useReminderChannelsQuery('b1'), {
      wrapper: wrap({ get } as unknown as ApiClient),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(get).toHaveBeenCalledWith('/businesses/b1/reminder-channels');
    expect(result.current.data).toEqual(['SMS']);
  });
});
