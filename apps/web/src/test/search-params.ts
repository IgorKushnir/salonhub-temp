import { useSyncExternalStore } from 'react';

/**
 * Replacement of `next/navigation`: `vi.mock('next/navigation', () => import('@/test/search-params'))`.
 * Like the router of Next, it follows the history of the browser.
 */
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
for (const method of ['replaceState', 'pushState'] as const) {
  const change = window.history[method].bind(window.history);
  window.history[method] = (...args) => {
    change(...args);
    notify();
  };
}
window.addEventListener('popstate', notify);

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
