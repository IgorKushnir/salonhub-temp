import { useSyncExternalStore } from 'react';

/**
 * Replacement of `next/navigation`: `vi.mock('next/navigation', () => import('@/test/search-params'))`.
 * Like the router of Next, it follows `history.replaceState`.
 */
const listeners = new Set<() => void>();
const replaceState = window.history.replaceState.bind(window.history);
window.history.replaceState = (...args) => {
  replaceState(...args);
  listeners.forEach((listener) => listener());
};

export const useSearchParams = () =>
  new URLSearchParams(
    useSyncExternalStore(
      (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      () => window.location.search,
    ),
  );
