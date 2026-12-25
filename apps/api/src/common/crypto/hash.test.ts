import { describe, expect, it } from 'vitest';
import {
  createOtpCode,
  createToken,
  hashSecret,
  hashToken,
  tokenMatches,
  verifySecret,
} from './hash';

describe('hashing', () => {
  it('stores passwords as argon2id', async () => {
    const stored = await hashSecret('correct horse');
    expect(stored).not.toContain('correct horse');
    expect(stored).toMatch(/^\$argon2id\$/);
    expect(await verifySecret(stored, 'correct horse')).toBe(true);
    expect(await verifySecret(stored, 'wrong horse')).toBe(false);
  });

  it('stores tokens as hashes', () => {
    const token = createToken();
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect(hashToken(token)).not.toBe(token);
    expect(tokenMatches(hashToken(token), token)).toBe(true);
    expect(tokenMatches(hashToken(token), createToken())).toBe(false);
  });

  it('creates 6-digit codes', () => {
    for (let i = 0; i < 50; i++) expect(createOtpCode()).toMatch(/^\d{6}$/);
  });
});
