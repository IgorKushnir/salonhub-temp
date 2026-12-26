import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../api';
import { ApiProvider } from './api-provider';
import { useAddressesQuery, useCitiesQuery, useCityQuery } from './city';

function setup<T>(hook: () => T, get = vi.fn().mockResolvedValue([])) {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={{ get } as unknown as ApiClient}>{children}</ApiProvider>
    </QueryClientProvider>
  );
  return { get, ...renderHook(hook, { wrapper }) };
}

describe('city queries', () => {
  it('searches cities and loads one', async () => {
    const cities = setup(() => useCitiesQuery('бров'));
    await waitFor(() => expect(cities.result.current.isSuccess).toBe(true));
    expect(cities.get).toHaveBeenCalledWith('/cities', { params: { search: 'бров' } });
    const city = setup(() => useCityQuery('c'));
    await waitFor(() => expect(city.result.current.isSuccess).toBe(true));
    expect(city.get).toHaveBeenCalledWith('/cities/c');
    expect(setup(() => useCityQuery(null)).get).not.toHaveBeenCalled();
  });

  it('searches addresses with a city and 3 characters, and does not repeat a failure', async () => {
    const { get, result } = setup(
      () => useAddressesQuery('c', ' Хре '),
      vi.fn().mockRejectedValue(new Error('503')),
    );
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(get).toHaveBeenCalledExactlyOnceWith('/cities/c/addresses', {
      params: { search: 'Хре' },
    });
    expect(setup(() => useAddressesQuery('c', 'Хр ')).get).not.toHaveBeenCalled();
    expect(setup(() => useAddressesQuery(null, 'Хрещ')).get).not.toHaveBeenCalled();
  });
});
