import { Logger } from '@nestjs/common';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { startR2 } from '../test/r2';
import { createImageStorage, type ImageStorage } from './image-storage';

let r2: Awaited<ReturnType<typeof startR2>>;
let storage: ImageStorage;
const config = () => ({
  endpoint: r2.env.R2_ENDPOINT,
  bucket: r2.env.R2_BUCKET,
  access_key_id: r2.env.R2_ACCESS_KEY_ID,
  secret_access_key: r2.env.R2_SECRET_ACCESS_KEY,
});
beforeAll(async () => {
  r2 = await startR2();
  storage = createImageStorage(config());
});
afterAll(() => r2.close());
afterEach(() => {
  r2.state.broken = false;
  vi.restoreAllMocks();
});

describe('createImageStorage', () => {
  it('is off without settings and refuses a half of them', async () => {
    const off = createImageStorage({ endpoint: '', bucket: '' });
    expect(off.enabled).toBe(false);
    await expect(off.put('a', Buffer.from('a'), 'image/webp')).rejects.toThrow();
    await off.remove(['a']);
    expect(() => createImageStorage({ ...config(), bucket: '' })).toThrow('R2_BUCKET');
  });
});

describe('R2ImageStorage', () => {
  it('stores a file as it is and removes it', async () => {
    await storage.put('user/1/a.webp', Buffer.from('image'), 'image/webp');
    const file = r2.files.get('user/1/a.webp')!;
    expect(file.content.toString()).toBe('image');
    expect(file.headers).toMatchObject({
      'content-type': 'image/webp',
      'cache-control': 'public, max-age=31536000, immutable',
    });
    await storage.remove(['user/1/a.webp']);
    expect(r2.files.size).toBe(0);
  });

  it('fails when a file is not stored, and only logs one that is not removed', async () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    r2.state.broken = true;
    await expect(storage.put('a', Buffer.from('a'), 'image/webp')).rejects.toThrow();
    await storage.remove(['a', 'b']);
    expect(log).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('a, b'));
  });
});
