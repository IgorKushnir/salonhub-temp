import { hash, verify } from '@node-rs/argon2';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

/** Argon2id (the library default): for passwords and one-time codes, which are easy to guess. */
export const hashSecret = (secret: string) => hash(secret);
export const verifySecret = (stored: string, secret: string) => verify(stored, secret);

/** 256 random bits: for refresh and invite tokens. */
export const createToken = () => randomBytes(32).toString('base64url');

/** A fast hash is enough for tokens, because they cannot be guessed. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function tokenMatches(stored: string, token: string): boolean {
  const expected = Buffer.from(stored);
  const actual = Buffer.from(hashToken(token));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export const createOtpCode = () => String(randomInt(1_000_000)).padStart(6, '0');
