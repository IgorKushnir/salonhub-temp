import type { TokenPair } from '@salonhub/shared';
import {
  createApiClient,
  createTokenRefresher,
  createTokenStore,
  REFRESH_TOKEN_STORAGE_KEY,
} from '@salonhub/shared/api';

const baseURL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export const tokenStore = createTokenStore();
export const refreshTokenStore = createTokenStore(REFRESH_TOKEN_STORAGE_KEY);

/** Call after any kind of sign-in. */
export function storeTokens({ access_token, refresh_token }: TokenPair) {
  tokenStore.set(access_token);
  refreshTokenStore.set(refresh_token);
}

/** Call on logout; also runs when the session is over. */
export function clearTokens() {
  tokenStore.clear();
  refreshTokenStore.clear();
}

export const apiClient = createApiClient({
  baseURL,
  getToken: tokenStore.get,
  onUnauthorized: clearTokens,
  refresh: createTokenRefresher({
    baseURL,
    accessToken: tokenStore,
    refreshToken: refreshTokenStore,
  }),
});
