import { beforeEach, describe, expect, it } from 'vitest';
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
});
