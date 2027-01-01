import type { AuthResult, RegisterUserInput } from '@salonhub/shared';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { randomInt } from 'node:crypto';
import { createLocalJWKSet, exportJWK, generateKeyPair, type JWTPayload, SignJWT } from 'jose';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { PROVIDER_KEYS } from '../auth/provider-token.verifier';
import type { ProviderKeys } from '../auth/types/auth.types';
import { configureApp } from '../configure-app';
import { testDatabaseUrl, uniquePhone, uniqueSlug } from './database';

export const GOOGLE_CLIENT_ID = 'google-client';
export const APPLE_CLIENT_ID = 'apple-client';
const ISSUERS = { GOOGLE: 'https://accounts.google.com', APPLE: 'https://appleid.apple.com' };

/** Keys that sign provider tokens in tests, so nothing reaches the network. */
export async function localProvider() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwks = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: 'RS256' }] });
  const keys: ProviderKeys = { GOOGLE: jwks, APPLE: jwks };
  const sign = (
    provider: keyof typeof ISSUERS,
    claims: JWTPayload,
    { expires = '1h', key = privateKey }: { expires?: string; key?: typeof privateKey } = {},
  ) =>
    new SignJWT({
      iss: ISSUERS[provider],
      aud: provider === 'GOOGLE' ? GOOGLE_CLIENT_ID : APPLE_CLIENT_ID,
      email_verified: true,
      ...claims,
    })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuedAt()
      .setExpirationTime(expires)
      .sign(key);
  return { keys, sign };
}

/** The whole API on the test database. */
export async function startApi(env: Record<string, string> = {}) {
  const provider = await localProvider();
  const before = { ...process.env };
  Object.assign(process.env, {
    DATABASE_URL: testDatabaseUrl(),
    JWT_SECRET: 'test-secret-test-secret-test-secret',
    GOOGLE_CLIENT_ID,
    APPLE_CLIENT_ID,
    // Never the real key of the developer.
    GEOAPIFY_API_KEY: '',
    SMS_SENDER: '',
    // Never the real bucket.
    S3_ENDPOINT: '',
    S3_BUCKET: '',
    S3_ACCESS_KEY_ID: '',
    S3_SECRET_ACCESS_KEY: '',
    ...env,
  });
  const restore = () => {
    process.env = before;
  };
  try {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PROVIDER_KEYS)
      .useValue(provider.keys)
      .compile();
    const app = module.createNestApplication<NestExpressApplication>({ logger: false });
    configureApp(app);
    // Lets each request come from its own address, so tests do not share a rate limit.
    app.set('trust proxy', true);
    await app.init();

    const send = (
      method: 'get' | 'post' | 'put' | 'patch' | 'delete',
      url: string,
      { body, token, ip = randomIp() }: { body?: object; token?: string; ip?: string } = {},
    ) => {
      const call = request(app.getHttpServer())[method](url).set('X-Forwarded-For', ip);
      if (token) call.set('Authorization', `Bearer ${token}`);
      return body ? call.send(body) : call;
    };
    const register = async (values: Partial<RegisterUserInput> = {}) => {
      const input = registration(values);
      const response = await send('post', '/users', { body: input });
      if (response.status !== 201) throw new Error(JSON.stringify(response.body));
      return { input, ...(response.body as AuthResult) };
    };
    return {
      send,
      register,
      sign: provider.sign,
      db: app.get(DataSource),
      app,
      // The configuration is read lazily, so the environment stays until the end.
      close: async () => {
        await app.close();
        restore();
      },
    };
  } catch (error) {
    restore();
    throw error;
  }
}
export type Api = Awaited<ReturnType<typeof startApi>>;

export const randomIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;

export const registration = (values: Partial<RegisterUserInput> = {}): RegisterUserInput => ({
  first_name: 'Anna',
  last_name: 'Koval',
  phone: uniquePhone(),
  email: `${uniqueSlug('anna')}@example.com`,
  password: 'password1',
  ...values,
});
