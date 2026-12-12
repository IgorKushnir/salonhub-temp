import type { InternalAxiosRequestConfig } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from './client';
import { ApiError } from './errors';

function stubAdapter(client: ReturnType<typeof createApiClient>, status: number, data: unknown = {}) {
  const seen: InternalAxiosRequestConfig[] = [];
  client.http.defaults.adapter = async (config) => {
    seen.push(config);
    const response = { data, status, statusText: '', headers: {}, config };
    if (status >= 400) {
      const { AxiosError } = await import('axios');
      throw new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response);
    }
    return response;
  };
  return seen;
}

describe('api client', () => {
  it('adds the Bearer token when present', async () => {
    const client = createApiClient({ baseURL: 'http://x', getToken: () => 'abc' });
    const seen = stubAdapter(client, 200, { ok: true });
    await expect(client.get('/me')).resolves.toEqual({ ok: true });
    expect(seen[0]!.headers.get('Authorization')).toBe('Bearer abc');
  });

  it('omits Authorization without a token', async () => {
    const client = createApiClient({ baseURL: 'http://x', getToken: () => null });
    const seen = stubAdapter(client, 200);
    await client.get('/public');
    expect(seen[0]!.headers.get('Authorization')).toBeFalsy();
  });

  it('throws ApiError and calls onUnauthorized on 401', async () => {
    const onUnauthorized = vi.fn();
    const client = createApiClient({ baseURL: 'http://x', onUnauthorized });
    stubAdapter(client, 401, { message: 'Nope' });
    const err = await client.get('/me').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 401, message: 'Nope' });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});
