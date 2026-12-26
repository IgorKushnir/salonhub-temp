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

  it('sends a list as a repeated key', () => {
    const client = createApiClient({ baseURL: 'http://x' });
    const params = { status: 'DONE', id: ['1', '2'], none: undefined };
    expect(client.http.getUri({ url: '/visits', params })).toBe('http://x/visits?status=DONE&id=1&id=2');
  });

  it('reports the code of the API', async () => {
    const client = createApiClient({ baseURL: 'http://x' });
    stubAdapter(client, 409, { code: 'EMAIL_TAKEN', message: 'Taken' });
    await expect(client.post('/users')).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });
  });
});

describe('token refresh', () => {
  /** A client whose server accepts only the token `new`. */
  function setup(refresh: () => Promise<boolean>) {
    let token = 'old';
    const refreshSpy = vi.fn(async () => {
      const renewed = await refresh();
      if (renewed) token = 'new';
      return renewed;
    });
    const onUnauthorized = vi.fn();
    const client = createApiClient({
      baseURL: 'http://x',
      getToken: () => token,
      onUnauthorized,
      refresh: refreshSpy,
    });
    const sent: unknown[] = [];
    client.http.defaults.adapter = async (config) => {
      const auth = config.headers.get('Authorization');
      sent.push(auth);
      const status = auth === 'Bearer new' ? 200 : 401;
      const response = { data: { url: config.url }, status, statusText: '', headers: {}, config };
      if (status === 200) return response;
      const { AxiosError } = await import('axios');
      throw new AxiosError('fail', 'ERR_BAD_REQUEST', config, null, response);
    };
    return { client, refreshSpy, onUnauthorized, sent };
  }

  it('is shared by parallel requests, which are then repeated', async () => {
    const { client, refreshSpy, onUnauthorized, sent } = setup(() => Promise.resolve(true));
    const urls = ['/1', '/2', '/3', '/4', '/5'];
    const results = await Promise.all(urls.map((url) => client.get(url)));
    expect(results).toEqual(urls.map((url) => ({ url })));
    expect(refreshSpy).toHaveBeenCalledExactlyOnceWith('old');
    expect(sent).toHaveLength(10);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('ends the session when it is rejected', async () => {
    const { client, onUnauthorized } = setup(() => Promise.resolve(false));
    await expect(client.get('/me')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('keeps the session when the server cannot be reached', async () => {
    const { client, onUnauthorized } = setup(() => Promise.reject(new Error('offline')));
    await expect(client.get('/me')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('is tried once per request', async () => {
    const refresh = vi.fn().mockResolvedValue(true);
    const onUnauthorized = vi.fn();
    const client = createApiClient({
      baseURL: 'http://x',
      getToken: () => 'same',
      onUnauthorized,
      refresh,
    });
    const seen = stubAdapter(client, 401);
    await expect(client.get('/me')).rejects.toMatchObject({ status: 401 });
    expect(refresh).toHaveBeenCalledOnce();
    expect(seen).toHaveLength(2);
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});
