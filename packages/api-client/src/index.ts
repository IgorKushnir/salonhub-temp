import type { HealthResponse } from '@salonhub/shared';

export interface ApiClientOptions {
  baseUrl: string;
  fetch?: typeof fetch;
}

export function createApiClient({ baseUrl, fetch: f = fetch }: ApiClientOptions) {
  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await f(`${baseUrl.replace(/\/$/, '')}${path}`, init);
    if (!res.ok) throw new Error(`API ${res.status} ${res.statusText}`);
    return (await res.json()) as T;
  }

  return {
    health: () => request<HealthResponse>('/health'),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
