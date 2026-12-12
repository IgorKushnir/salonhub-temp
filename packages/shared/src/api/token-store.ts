export interface TokenStore {
  get(): string | null;
  set(token: string): void;
  clear(): void;
}

export const TOKEN_STORAGE_KEY = 'salonhub.access_token';

/** Token store backed by localStorage (falls back to memory on the server). */
export function createTokenStore(key: string = TOKEN_STORAGE_KEY): TokenStore {
  let memory: string | null = null;
  const storage = () => (typeof window === 'undefined' ? null : window.localStorage);
  return {
    get: () => storage()?.getItem(key) ?? memory,
    set(token) {
      memory = token;
      storage()?.setItem(key, token);
    },
    clear() {
      memory = null;
      storage()?.removeItem(key);
    },
  };
}
