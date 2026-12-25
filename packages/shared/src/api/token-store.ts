export interface TokenStore {
  get(): string | null;
  set(token: string): void;
  clear(): void;
  /** Calls the listener when the token changes, also in another tab. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}

export const TOKEN_STORAGE_KEY = 'salonhub.access_token';
export const REFRESH_TOKEN_STORAGE_KEY = 'salonhub.refresh_token';

/** Token store backed by localStorage (falls back to memory on the server). */
export function createTokenStore(key: string = TOKEN_STORAGE_KEY): TokenStore {
  let memory: string | null = null;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  const storage = () => (typeof window === 'undefined' ? null : window.localStorage);
  return {
    get: () => {
      const stored = storage();
      return stored ? stored.getItem(key) : memory;
    },
    set(token) {
      memory = token;
      storage()?.setItem(key, token);
      notify();
    },
    clear() {
      memory = null;
      storage()?.removeItem(key);
      notify();
    },
    subscribe(listener) {
      // `storage` fires only in the other tabs; its key is null when everything was cleared.
      const onStorage = (event: StorageEvent) => {
        if (event.key === key || event.key === null) listener();
      };
      listeners.add(listener);
      if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(listener);
        if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
      };
    },
  };
}
