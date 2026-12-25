import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTokenStore } from './token-store';

describe('token store', () => {
  beforeEach(() => window.localStorage.clear());

  it('sets, gets and clears the token', () => {
    const store = createTokenStore('t');
    expect(store.get()).toBeNull();
    store.set('abc');
    expect(store.get()).toBe('abc');
    expect(window.localStorage.getItem('t')).toBe('abc');
    store.clear();
    expect(store.get()).toBeNull();
  });

  it('reports changes, also from another tab', () => {
    const store = createTokenStore('t');
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    store.set('abc');
    store.clear();
    expect(listener).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new StorageEvent('storage', { key: 't' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    expect(listener).toHaveBeenCalledTimes(3);
    unsubscribe();
    store.set('abc');
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('forgets a token removed by another tab', () => {
    const store = createTokenStore('t');
    store.set('abc');
    window.localStorage.removeItem('t');
    expect(store.get()).toBeNull();
  });
});
