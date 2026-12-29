'use client';

import { useSyncExternalStore } from 'react';
import { refreshTokenStore } from './api';

/** Whether this browser has a session; `null` on the server and until hydration. */
export function useSignedIn(): boolean | null {
  return useSyncExternalStore(
    refreshTokenStore.subscribe,
    () => refreshTokenStore.get() !== null,
    () => null,
  );
}

/**
 * Set while the user signs out on purpose, so that a page for signed-in users opens the home page
 * and not login.
 */
export const signingOut = { current: false };
