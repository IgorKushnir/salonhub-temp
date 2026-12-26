import { UserSchema } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  AuthIdentity,
  Business,
  Client,
  Employee,
  Favorite,
  Media,
  ModerationEvent,
  Notification,
  OtpCode,
  Review,
  Session,
  User,
} from '../database/entities';
import { uniqueSlug } from '../test/database';
import { factories } from '../test/factories';
import { type Api, registration, startApi } from '../test/http';

let api: Api;
const make = factories(() => api.db);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const findUser = (id: string) => api.db.manager.findOneBy(User, { id });
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

describe('POST /users', () => {
  it('creates the account and signs the person in', async () => {
    const body = registration({ birthday: '1990-05-04', locale: 'ua' });
    const response = await api.send('post', '/users', { body });
    expect(response.status).toBe(201);
    const { password, ...profile } = body;
    expect(response.body.user).toMatchObject({ ...profile, news_subscribed: false, avatar: null });
    expect(JSON.stringify(response.body)).not.toMatch(/password|hash/);

    const stored = await findUser(response.body.user.id);
    expect(stored?.password_hash).toMatch(/^\$argon2id\$/);
    expect(stored?.password_hash).not.toContain(password);
    expect(stored?.email_verified_at).toBeNull();
    const { access_token: token } = response.body.tokens;
    expect((await api.send('get', '/users/me', { token })).status).toBe(200);
  });

  it.each([
    ['phone', undefined],
    ['birthday', tomorrow()],
    ['password', '12345'],
  ])('answers 400 and names an invalid %s', async (field, value) => {
    const body = registration({ [field]: value });
    const response = await api.send('post', '/users', { body });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'VALIDATION_FAILED', issues: [{ path: [field] }] });
  });

  it('says which contact is taken', async () => {
    const { input } = await api.register();
    const email = await api.send('post', '/users', {
      body: registration({ email: input.email.toUpperCase() }),
    });
    expect([email.status, email.body.code]).toEqual([409, 'EMAIL_TAKEN']);
    const body = registration({ phone: input.phone });
    const phone = await api.send('post', '/users', { body });
    expect([phone.status, phone.body.code]).toEqual([409, 'PHONE_TAKEN']);
    expect(await api.db.manager.existsBy(User, { email: body.email })).toBe(false);
  });

  it('creates one account for simultaneous requests', async () => {
    const { email } = registration();
    const responses = await Promise.all(
      [1, 2].map(() => api.send('post', '/users', { body: registration({ email }) })),
    );
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(responses.find((r) => r.status === 409)?.body.code).toBe('EMAIL_TAKEN');
    expect(await api.db.manager.countBy(User, { email })).toBe(1);
  });
});

describe('GET /users/me', () => {
  it('returns exactly the private view', async () => {
    const { user, tokens } = await api.register();
    const response = await api.send('get', '/users/me', { token: tokens.access_token });
    expect(response.body).toEqual(user);
    expect(Object.keys(response.body).sort()).toEqual(Object.keys(UserSchema.shape).sort());
  });

  it('needs a valid access token', async () => {
    for (const token of [undefined, 'nonsense']) {
      const response = await api.send('get', '/users/me', { token });
      expect([response.status, response.body.code]).toEqual([401, 'UNAUTHORIZED']);
    }
  });

  it('offers no access to other people', async () => {
    const [a, b] = await Promise.all([api.register(), api.register()]);
    const token = a.tokens.access_token;
    expect((await api.send('get', `/users/${b.user.id}`, { token })).status).toBe(404);
    expect((await api.send('get', '/users', { token })).status).toBe(404);
  });
});

describe('PATCH /users/me', () => {
  it('changes only the given fields', async () => {
    const { user, tokens } = await api.register({ birthday: '1990-05-04' });
    const token = tokens.access_token;
    const patch = (body: object) => api.send('patch', '/users/me', { token, body });

    const renamed = await patch({ first_name: 'Olha' });
    expect(renamed.status).toBe(200);
    expect(renamed.body).toEqual({
      ...user,
      first_name: 'Olha',
      updated_at: expect.any(String) as string,
    });
    const next = { locale: 'ua', birthday: null, news_subscribed: true };
    expect((await patch(next)).body).toMatchObject({ first_name: 'Olha', ...next });
    expect((await patch({})).status).toBe(200);
  });

  it.each(['id', 'email', 'phone', 'password_hash', 'created_at', 'deleted_at'])(
    'rejects %s',
    async (field) => {
      const { user, tokens } = await api.register();
      const response = await api.send('patch', '/users/me', {
        token: tokens.access_token,
        body: { first_name: 'Olha', [field]: 'x' },
      });
      expect(response.status).toBe(400);
      expect((await findUser(user.id))?.first_name).toBe('Anna');
    },
  );

  it('accepts only an own avatar', async () => {
    const [mine, other] = await Promise.all([api.register(), api.register()]);
    const avatar = (owner_id: string) =>
      api.db.manager.save(
        api.db.manager.create(Media, {
          owner_type: 'USER',
          owner_id,
          kind: 'AVATAR',
          storage_key: uniqueSlug('key'),
        }),
      );
    const [own, foreign] = await Promise.all([avatar(mine.user.id), avatar(other.user.id)]);
    const set = (id: string) =>
      api.send('patch', '/users/me', { token: mine.tokens.access_token, body: { avatar: id } });
    expect((await set(foreign.id)).status).toBe(422);
    expect((await set(own.id)).body.avatar).toBe(own.id);
  });
});

describe('DELETE /users/me', () => {
  const remove = (token?: string) => api.send('delete', '/users/me', { token });

  it('needs a valid access token', async () => {
    expect((await remove()).status).toBe(401);
  });

  it('removes an account without history', async () => {
    const { user, tokens, input } = await api.register();
    expect((await remove(tokens.access_token)).status).toBe(204);
    expect(await findUser(user.id)).toBeNull();
    expect(await api.db.manager.countBy(Session, { user_id: user.id })).toBe(0);
    const again = await api.register({ email: input.email, phone: input.phone });
    expect(again.user.id).not.toBe(user.id);
  });

  it('refuses to delete the owner of a business', async () => {
    const { user, tokens } = await api.register();
    await make.business({ owner_id: user.id });
    const response = await remove(tokens.access_token);
    expect([response.status, response.body.code]).toEqual([409, 'USER_OWNS_BUSINESS']);
    expect(await findUser(user.id)).toMatchObject({ email: user.email, deleted_at: null });
  });

  it('anonymizes a former owner, because the deleted business refers to the account', async () => {
    const former = await api.register();
    const kept = await make.business({
      owner_id: former.user.id,
      status: 'HIDDEN',
      deleted_at: new Date(),
    });
    const live = await make.business({ owner_id: former.user.id });
    expect((await remove(former.tokens.access_token)).status).toBe(409);
    await api.db.manager.delete(Business, live.id);
    expect((await remove(former.tokens.access_token)).status).toBe(204);
    expect(await findUser(former.user.id)).toMatchObject({ first_name: 'Deleted user' });
    expect(await api.db.manager.existsBy(Business, { id: kept.id })).toBe(true);
  });

  it('keeps the account of a platform admin as a shell', async () => {
    const { user, tokens } = await api.register();
    const business = await make.business();
    await api.db.manager.insert(ModerationEvent, {
      business_id: business.id,
      admin_id: user.id,
      action: 'APPROVE',
    });
    await remove(tokens.access_token);
    expect((await findUser(user.id))?.deleted_at).toBeInstanceOf(Date);
  });

  it('erases personal data but keeps the history of the business', async () => {
    const { manager } = api.db;
    const { user, tokens, input } = await api.register({
      first_name: uniqueSlug('Zoriana'),
      last_name: uniqueSlug('Petrenko'),
      birthday: '1987-06-05',
    });
    const other = await api.send('post', '/auth/login', {
      body: { email: input.email, password: input.password },
    });
    const salon = await make.salon();
    const client = await make.client(salon.business.id, { user_id: user.id, first_name: 'Regular' });
    const employee = await make.employee(salon.business.id, { user_id: user.id });
    const appointment = await make.appointment({ ...salon, client }, '2026-03-02T10:00:00Z', {
      created_by: user.id,
      status: 'COMPLETED',
    });
    const review = await manager.save(
      manager.create(Review, {
        appointment_id: appointment.id,
        business_id: salon.business.id,
        employee_id: salon.employee.id,
        user_id: user.id,
        rating: 5,
      }),
    );
    const avatar = await manager.save(
      manager.create(Media, {
        owner_type: 'USER',
        owner_id: user.id,
        kind: 'AVATAR',
        storage_key: uniqueSlug('key'),
      }),
    );
    await manager.update(User, user.id, { avatar: avatar.id });
    const subject = uniqueSlug('g');
    await manager.insert(AuthIdentity, {
      user_id: user.id,
      provider: 'GOOGLE',
      provider_subject: subject,
      email: user.email,
    });
    await manager.insert(Favorite, { user_id: user.id, business_id: salon.business.id });
    await manager.insert(OtpCode, {
      destination: user.phone!,
      purpose: 'LOGIN',
      code_hash: 'x',
      expires_at: new Date(),
    });
    await manager.insert(Notification, {
      recipient_user_id: user.id,
      recipient_contact: user.email,
      locale: 'en',
      channel: 'EMAIL',
      template: 'appointment_reminder',
      payload: { client: user.first_name },
      planned_at: new Date(),
    });

    expect((await remove(tokens.access_token)).status).toBe(204);

    const secrets = [user.email, user.phone, user.first_name, user.last_name, user.birthday];
    for (const table of [
      'users',
      'auth_identities',
      'sessions',
      'otp_codes',
      'favorites',
      'notifications',
      'media',
    ]) {
      const rows = JSON.stringify(await api.db.query(`SELECT t::text AS row FROM "${table}" t`));
      for (const secret of secrets) expect(rows, table).not.toContain(secret);
    }
    expect(await findUser(user.id)).toMatchObject({
      first_name: 'Deleted user',
      last_name: null,
      birthday: null,
      avatar: null,
      password_hash: null,
    });
    expect(await manager.existsBy(Media, { id: avatar.id })).toBe(false);
    expect(await manager.countBy(Session, { user_id: user.id })).toBe(0);
    expect(await manager.countBy(Favorite, { user_id: user.id })).toBe(0);
    expect(await manager.findOneBy(Review, { id: review.id })).toMatchObject({ rating: 5 });
    expect(await manager.findOneBy(Client, { id: client.id })).toMatchObject({
      first_name: 'Regular',
      user_id: null,
    });
    expect((await manager.findOneBy(Employee, { id: employee.id }))?.user_id).toBeNull();

    // The other device is signed out, and no way of signing in leads back to the account.
    const token = other.body.tokens.access_token as string;
    expect((await api.send('get', '/users/me', { token })).status).toBe(401);
    const login = { email: input.email, password: input.password };
    expect((await api.send('post', '/auth/login', { body: login })).status).toBe(401);
    const google = await api.send('post', '/auth/provider', {
      body: {
        provider: 'GOOGLE',
        id_token: await api.sign('GOOGLE', { sub: subject, email: input.email }),
      },
    });
    expect(google.status).toBe(200);
    expect(google.body.user.id).not.toBe(user.id);
  });
});
