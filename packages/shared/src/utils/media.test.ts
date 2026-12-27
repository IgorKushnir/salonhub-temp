import { afterEach, describe, expect, it, vi } from 'vitest';
import { mediaUrl } from './media';

const image = { storage_key: 'businesses/a b/cover#1.webp' };

describe('mediaUrl', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('joins the address of the storage and the key', () => {
    const url = 'https://media.example/x/businesses/a%20b/cover%231.webp';
    expect(mediaUrl(image, 'https://media.example/x')).toBe(url);
    expect(mediaUrl(image, 'https://media.example/x/')).toBe(url);
  });

  it('takes the address from the environment', () => {
    vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', 'https://media.example');
    expect(mediaUrl({ storage_key: 'a.webp' })).toBe('https://media.example/a.webp');
  });

  it('has no address without an image or a storage', () => {
    vi.stubEnv('NEXT_PUBLIC_MEDIA_URL', '');
    expect(mediaUrl(image)).toBeNull();
    expect(mediaUrl(null, 'https://media.example')).toBeNull();
    expect(mediaUrl(undefined, 'https://media.example')).toBeNull();
  });
});
