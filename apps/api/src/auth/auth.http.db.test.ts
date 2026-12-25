import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthIdentity, Session, User } from '../database/entities';
import { uniqueSlug } from '../test/database';
import { type Api, randomIp, registration, startApi } from '../test/http';
import { TokenService } from './token.service';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const login = (email: string, password: string, ip?: string) =>
  api.send('post', '/auth/login', { body: { email, password }, ip });
const refresh = (refresh_token: string) =>
  api.send('post', '/auth/refresh', { body: { refresh_token } });
const me = (token: string) => api.send('get', '/users/me', { token });
const sessionOf = (refresh_token: string) =>
  api.db.manager.findOneByOrFail(Session, { id: refresh_token.split('.')[0]! });

describe('POST /auth/login', () => {
  it('starts another session, whatever the letter case of the email', async () => {
    const { input, user, tokens } = await api.register();
    const response = await login(input.email.toUpperCase(), input.password);
    expect(response.status).toBe(200);
    expect(response.body.user).toEqual(user);
    expect((await me(response.body.tokens.access_token)).status).toBe(200);
    expect((await me(tokens.access_token)).status).toBe(200);
  });

  it('gives one answer to every wrong attempt', async () => {
    const { input } = await api.register();
    const { email } = registration();
    await api.db.manager.insert(User, { email, first_name: 'Anna' }); // no password
    const answers = [
      await login(input.email, 'wrong-password'),
      await login(registration().email, input.password),
      await login(email, input.password),
    ];
    for (const { status, body } of answers) {
      expect(status).toBe(401);
      expect(body).toEqual(answers[0]!.body);
    }
    expect(answers[0]!.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('is limited to 10 attempts a minute per address', async () => {
    const { input } = await api.register();
    const ip = randomIp();
    for (let i = 0; i < 10; i++) {
      expect((await login('nobody@example.com', 'wrong', ip)).status).toBe(401);
    }
    const blocked = await login(input.email, input.password, ip);
    expect([blocked.status, blocked.body.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
    expect((await login(input.email, input.password)).status).toBe(200);
    // Other endpoints count separately.
    const other = await api.send('post', '/users', { body: registration(), ip });
    expect(other.status).toBe(201);
  });
});

describe('sessions', () => {
  it('rotate the refresh token without moving the end date', async () => {
    const { tokens } = await api.register();
    const next = await refresh(tokens.refresh_token);
    expect(next.status).toBe(200);
    expect(next.body.refresh_token).not.toBe(tokens.refresh_token);
    expect(next.body.expires_at).toBe(tokens.expires_at);
    const days = (new Date(tokens.expires_at).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeCloseTo(30, 1);
    expect((await me(next.body.access_token)).status).toBe(200);
    expect((await refresh(next.body.refresh_token)).status).toBe(200);
  });

  it('are closed when a rotated token is reused', async () => {
    const { tokens } = await api.register();
    const next = await refresh(tokens.refresh_token);
    expect((await refresh(tokens.refresh_token)).status).toBe(401);
    expect((await sessionOf(tokens.refresh_token)).revoked_at).toBeInstanceOf(Date);
    expect((await refresh(next.body.refresh_token)).status).toBe(401);
    expect((await me(next.body.access_token)).status).toBe(401);
  });

  it('end at the expiry date', async () => {
    const { tokens } = await api.register();
    const { id } = await sessionOf(tokens.refresh_token);
    await api.db.manager.update(Session, id, { expires_at: new Date(Date.now() - 1000) });
    expect((await refresh(tokens.refresh_token)).status).toBe(401);
    expect((await me(tokens.access_token)).status).toBe(401);
  });

  it('reject malformed, forged and expired tokens', async () => {
    const { user, tokens } = await api.register();
    for (const token of ['x', 'x.y', `${user.id}.y`])
      expect((await refresh(token)).status).toBe(401);
    const [head, payload] = tokens.access_token.split('.');
    expect((await me(`${head}.${payload}.AAAA`)).status).toBe(401);
    const auth = { user_id: user.id, session_id: tokens.refresh_token.split('.')[0]! };
    const service = api.app.get(TokenService, { strict: false });
    const old = (minutes: number) => service.sign(auth, new Date(Date.now() - minutes * 60_000));
    expect((await me(await old(14))).status).toBe(200);
    expect((await me(await old(16))).status).toBe(401);
  });

  it('end on logout, on this device only', async () => {
    const { input, tokens } = await api.register();
    const other = await login(input.email, input.password);
    const token = tokens.access_token;
    expect((await api.send('post', '/auth/logout', { token })).status).toBe(204);
    expect((await me(token)).status).toBe(401);
    expect((await refresh(tokens.refresh_token)).status).toBe(401);
    expect((await me(other.body.tokens.access_token)).status).toBe(200);
  });
});

describe('POST /auth/provider', () => {
  const email = () => `${uniqueSlug('ira')}@example.com`;
  const signIn = async (
    provider: 'GOOGLE' | 'APPLE',
    claims: Record<string, unknown>,
    extra: object = {},
  ) =>
    api.send('post', '/auth/provider', {
      body: { provider, id_token: await api.sign(provider, claims), ...extra },
    });
  const count = async (user_id: string) => [
    await api.db.manager.countBy(AuthIdentity, { user_id }),
    await api.db.manager.countBy(Session, { user_id }),
  ];

  it('creates an account once and recognizes it later, even with another email', async () => {
    const claims = {
      sub: uniqueSlug('g'),
      email: email(),
      given_name: 'Ira',
      family_name: 'Bondar',
    };
    const first = await signIn('GOOGLE', claims, { locale: 'ua' });
    expect(first.status).toBe(200);
    expect(first.body.user).toMatchObject({
      email: claims.email,
      first_name: 'Ira',
      last_name: 'Bondar',
      phone: null,
      locale: 'ua',
    });
    const { id } = first.body.user;
    const stored = await api.db.manager.findOneByOrFail(User, { id });
    expect(stored.password_hash).toBeNull();
    expect(stored.email_verified_at).toBeInstanceOf(Date);

    const second = await signIn('GOOGLE', { ...claims, email: email() });
    expect(second.body.user).toEqual(first.body.user);
    expect(await count(id)).toEqual([1, 2]);
  });

  it('takes the Apple name from the request, else from the email', async () => {
    const relay = `${uniqueSlug('relay')}@privaterelay.appleid.com`;
    const named = await signIn(
      'APPLE',
      { sub: uniqueSlug('a'), email: relay, email_verified: 'true' },
      { first_name: 'Ira' },
    );
    expect(named.body.user).toMatchObject({ email: relay, first_name: 'Ira', last_name: null });
    const address = email();
    const unnamed = await signIn('APPLE', { sub: uniqueSlug('a'), email: address });
    expect(unnamed.body.user.first_name).toBe(address.split('@')[0]);
  });

  it('needs a verified email for a new account', async () => {
    for (const claims of [{}, { email: email(), email_verified: false }]) {
      const response = await signIn('GOOGLE', { sub: uniqueSlug('g'), ...claims });
      expect([response.status, response.body.code]).toEqual([422, 'PROVIDER_EMAIL_REQUIRED']);
    }
  });

  it('creates one account for simultaneous first sign-ins', async () => {
    const claims = { sub: uniqueSlug('g'), email: email() };
    const responses = await Promise.all([signIn('GOOGLE', claims), signIn('GOOGLE', claims)]);
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    expect(responses[0]!.body.user.id).toBe(responses[1]!.body.user.id);
    expect(await api.db.manager.countBy(User, { email: claims.email })).toBe(1);
  });

  it('connects a second provider when the email is proven', async () => {
    const address = email();
    const google = await signIn('GOOGLE', { sub: uniqueSlug('g'), email: address });
    const apple = await signIn('APPLE', { sub: uniqueSlug('a'), email: address });
    expect(apple.status).toBe(200);
    expect(apple.body.user.id).toBe(google.body.user.id);
    expect(await count(google.body.user.id)).toEqual([2, 2]);
  });

  it('asks for the password when the email is only typed at registration', async () => {
    const { user, input } = await api.register();
    const claims = { sub: uniqueSlug('g'), email: input.email };

    const refused = await signIn('GOOGLE', claims);
    expect([refused.status, refused.body.code]).toEqual([409, 'ACCOUNT_LINK_REQUIRED']);
    const wrong = await signIn('GOOGLE', claims, { password: 'wrong-password' });
    expect([wrong.status, wrong.body.code]).toEqual([401, 'INVALID_CREDENTIALS']);
    expect(await count(user.id)).toEqual([0, 1]);

    const linked = await signIn('GOOGLE', claims, { password: input.password });
    expect(linked.status).toBe(200);
    expect(linked.body.user.id).toBe(user.id);
    expect(await count(user.id)).toEqual([1, 2]);
    // The email now counts as proven.
    expect((await signIn('APPLE', { sub: uniqueSlug('a'), email: input.email })).status).toBe(200);
  });

  it('rejects a token for another application', async () => {
    const response = await signIn('GOOGLE', { sub: 'g', email: email(), aud: 'another-app' });
    expect([response.status, response.body.code]).toEqual([401, 'INVALID_PROVIDER_TOKEN']);
  });
});
