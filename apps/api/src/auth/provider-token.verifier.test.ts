import type { ConfigService } from '@nestjs/config';
import { generateKeyPair } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { APPLE_CLIENT_ID, GOOGLE_CLIENT_ID, localProvider } from '../test/http';
import { ProviderTokenVerifier } from './provider-token.verifier';
import type { ProviderKeys } from './types/auth.types';

const config = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;
const configured = config({ GOOGLE_CLIENT_ID, APPLE_CLIENT_ID });
const claims = { sub: 's-1', email: 'Ira@Example.com' };

let provider: Awaited<ReturnType<typeof localProvider>>;
let verifier: ProviderTokenVerifier;
beforeAll(async () => {
  provider = await localProvider();
  verifier = new ProviderTokenVerifier(configured, provider.keys);
});

describe('ProviderTokenVerifier', () => {
  it('reads the identity from a valid token', async () => {
    const token = await provider.sign('GOOGLE', { ...claims, given_name: 'Ira' });
    await expect(verifier.verify('GOOGLE', token)).resolves.toEqual({
      subject: 's-1',
      email: 'ira@example.com',
      first_name: 'Ira',
      last_name: null,
    });
  });

  it('ignores an email the provider has not verified', async () => {
    const token = await provider.sign('APPLE', { ...claims, email_verified: 'false' });
    expect((await verifier.verify('APPLE', token)).email).toBeNull();
  });

  it.each([
    ['audience', () => provider.sign('GOOGLE', { ...claims, aud: 'other' })],
    ['issuer', () => provider.sign('GOOGLE', { ...claims, iss: 'https://evil.example' })],
    ['provider', () => provider.sign('APPLE', claims)],
    ['expiry', () => provider.sign('GOOGLE', claims, { expires: '-1h' })],
    [
      'signature',
      async () =>
        provider.sign('GOOGLE', claims, { key: (await generateKeyPair('RS256')).privateKey }),
    ],
    ['format', () => Promise.resolve('nonsense')],
  ])('rejects a wrong %s', async (_, token) => {
    await expect(verifier.verify('GOOGLE', await token())).rejects.toMatchObject({
      status: 401,
      response: { code: 'INVALID_PROVIDER_TOKEN' },
    });
  });

  it('answers 503 when the provider is not set up or cannot be reached', async () => {
    const token = await provider.sign('GOOGLE', claims);
    const off = new ProviderTokenVerifier(config({ GOOGLE_CLIENT_ID: '' }), provider.keys);
    await expect(off.verify('GOOGLE', token)).rejects.toMatchObject({
      status: 503,
      response: { code: 'PROVIDER_NOT_CONFIGURED' },
    });
    const keys = { GOOGLE: () => Promise.reject(new TypeError('fetch failed')) };
    const offline = new ProviderTokenVerifier(configured, keys as unknown as ProviderKeys);
    await expect(offline.verify('GOOGLE', token)).rejects.toMatchObject({
      status: 503,
      response: { code: 'PROVIDER_UNAVAILABLE' },
    });
  });
});
