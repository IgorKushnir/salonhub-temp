import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './errors';
import { createTokenRefresher } from './refresh';
import { createTokenStore } from './token-store';

const accessToken = createTokenStore('access');
const refreshToken = createTokenStore('refresh');
const pair = { access_token: 'a2', refresh_token: 'r2', expires_at: '2026-06-01T00:00:00Z' };
const refresher = (request: () => Promise<typeof pair>) =>
  createTokenRefresher({ baseURL: 'http://x', accessToken, refreshToken, request });

describe('token refresher', () => {
  beforeEach(() => {
    accessToken.set('a1');
    refreshToken.set('r1');
  });

  it('stores the new pair', async () => {
    const request = vi.fn().mockResolvedValue(pair);
    await expect(refresher(request)('a1')).resolves.toBe(true);
    expect(request).toHaveBeenCalledWith('r1');
    expect([accessToken.get(), refreshToken.get()]).toEqual(['a2', 'r2']);
  });

  it('uses the tokens another tab has just stored', async () => {
    accessToken.set('from-other-tab');
    const request = vi.fn();
    await expect(refresher(request)('a1')).resolves.toBe(true);
    expect(request).not.toHaveBeenCalled();
  });

  it('reports the end of the session', async () => {
    const rejected = () => Promise.reject(new ApiError('no', { status: 401 }));
    await expect(refresher(rejected)('a1')).resolves.toBe(false);
    refreshToken.clear();
    await expect(refresher(() => Promise.resolve(pair))('a1')).resolves.toBe(false);
  });

  it('passes a network failure on and keeps the tokens', async () => {
    const offline = () => Promise.reject(new ApiError('Network Error'));
    await expect(refresher(offline)('a1')).rejects.toThrow('Network Error');
    expect([accessToken.get(), refreshToken.get()]).toEqual(['a1', 'r1']);
  });

  it('does not sign the user in again after a logout during the refresh', async () => {
    const request = async () => {
      accessToken.clear();
      refreshToken.clear();
      return pair;
    };
    await expect(refresher(request)('a1')).resolves.toBe(false);
    expect(accessToken.get()).toBeNull();
  });
});
