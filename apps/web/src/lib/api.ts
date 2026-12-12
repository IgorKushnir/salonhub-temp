import { createApiClient, createTokenStore } from '@salonhub/shared/api';

export const tokenStore = createTokenStore();

export const apiClient = createApiClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000',
  getToken: tokenStore.get,
  onUnauthorized: tokenStore.clear,
});
