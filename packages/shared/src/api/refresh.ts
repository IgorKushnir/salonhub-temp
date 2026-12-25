import type { TokenPair } from '../schemas/identity';
import { createApiClient } from './client';
import { ApiError } from './errors';
import type { TokenStore } from './token-store';

export interface TokenRefresherOptions {
  baseURL: string;
  accessToken: TokenStore;
  refreshToken: TokenStore;
  /** Asks the server for a new pair; replaced in tests. */
  request?: (refresh_token: string) => Promise<TokenPair>;
}

const LOCK = 'salonhub.refresh';

/** Runs one refresh at a time across tabs: a second use of the same token would end the session. */
function exclusively<T>(work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks ? (locks.request(LOCK, work) as Promise<T>) : work();
}

/** The `refresh` option of `createApiClient`. */
export function createTokenRefresher({
  baseURL,
  accessToken,
  refreshToken,
  request = (refresh_token) =>
    createApiClient({ baseURL }).post<TokenPair>('/auth/refresh', { refresh_token }),
}: TokenRefresherOptions) {
  return (rejected_token: string): Promise<boolean> =>
    exclusively(async () => {
      const current = accessToken.get();
      if (current && current !== rejected_token) return true; // another tab was faster
      const token = refreshToken.get();
      if (!token) return false;
      let tokens: TokenPair;
      try {
        tokens = await request(token);
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 400)) return false;
        throw error;
      }
      if (refreshToken.get() !== token) return false; // signed out in the meantime
      refreshToken.set(tokens.refresh_token);
      accessToken.set(tokens.access_token);
      return true;
    });
}
