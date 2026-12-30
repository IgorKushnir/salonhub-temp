import {
  type Admin,
  type AdminInvite as AdminInviteView,
  AdminInviteSchema,
  AdminSchema,
  type CreatedAdminInvite,
  CreatedAdminInviteSchema,
} from '@salonhub/shared';
import { randomUUID } from 'node:crypto';
import type { FindOptionsWhere } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashToken } from '../common/crypto/hash';
import { AdminInvite, ModerationEvent, User } from '../database/entities';
import { expectSqlState, uniqueSlug } from '../test/database';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';
import { AdminInviteService } from './admin-invite.service';

let api: Api;
const make = factories(() => api.db);
const { admin, person, owner } = people(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

type Person = Awaited<ReturnType<typeof person>>;
const HOUR = 3_600_000;
const uniqueEmail = () => `${uniqueSlug('new')}@example.com`;
const invites = (where: FindOptionsWhere<AdminInvite>) => api.db.manager.findBy(AdminInvite, where);
const isAdmin = async (id: string) => (await api.db.manager.findOneByOrFail(User, { id })).is_admin;
const accept = (user: Person, token: string) => user.post('/admin-invites/accept', { token });

async function invite(inviter: Person, email = uniqueEmail()) {
  const response = await inviter.post('/admin/invites', { email });
  expect(response.status).toBe(201);
  return response.body as CreatedAdminInvite;
}
const NOT_VALID = [409, 'INVITE_NOT_VALID'];

describe('access to /admin', () => {
  interface Layer {
    route?: { path: string; methods: Record<string, boolean> };
  }

  it('is refused on every route to visitors and to a business owner', async () => {
    const { user } = await owner();
    const { router } = api.app.getHttpAdapter().getInstance() as { router: { stack: Layer[] } };
    const routes = router.stack.flatMap(({ route }) =>
      route && /^\/admin(\/|$)/.test(route.path)
        ? Object.keys(route.methods).map((method) => ({ method, path: route.path }))
        : [],
    );
    expect(routes.length).toBeGreaterThanOrEqual(5);
    for (const { method, path } of routes) {
      const url = path.replace(/:\w+/g, randomUUID());
      const send = (token?: string) => api.send(method as 'get', url, { token });
      expect((await send()).status, `${method} ${path}`).toBe(401);
      const refused = await send(user.token);
      expect(answer(refused), `${method} ${path}`).toEqual([403, 'FORBIDDEN']);
      expect(Object.keys(refused.body as object).sort()).toEqual(['code', 'message', 'statusCode']);
    }
  });

  it('ends at once when the right is taken away', async () => {
    const [first, second] = await Promise.all([admin(), admin()]);
    expect((await second.get('/admin/admins')).status).toBe(200);
    expect((await first.delete(`/admin/admins/${second.id}`)).status).toBe(204);
    expect(answer(await second.get('/admin/admins'))).toEqual([403, 'FORBIDDEN']);
    expect((await second.get('/users/me')).body.is_admin).toBe(false);
  });

  it('cannot be taken by a user', async () => {
    const user = await person();
    expect((await user.get('/users/me')).body.is_admin).toBe(false);
    const response = await user.patch('/users/me', { is_admin: true });
    expect(answer(response)).toEqual([400, 'VALIDATION_FAILED']);
    expect(await isAdmin(user.id)).toBe(false);
    await expect(api.register({ is_admin: true } as never)).rejects.toThrow('VALIDATION_FAILED');
  });

  it('is not possible for a deleted account', async () => {
    const user = await make.user();
    await expectSqlState(
      api.db.query('UPDATE users SET deleted_at = now(), is_admin = true WHERE id = $1', [user.id]),
      '23514',
    );
  });
});

describe('admins', () => {
  it('are listed with their names and the email of the invite', async () => {
    const first = await admin();
    const email = uniqueEmail();
    const second = await person({ email, first_name: 'Olha', birthday: '1990-05-04' });
    const { token } = await invite(first, email);
    expect((await accept(second, token)).status).toBe(204);
    expect((await second.get('/users/me')).body.is_admin).toBe(true);

    const response = await second.get('/admin/admins');
    expect(response.status).toBe(200);
    const list = response.body as Admin[];
    expect(AdminSchema.array().parse(list)).toEqual(list);
    const entry = (id: string) => list.find((item) => item.id === id);
    expect(entry(first.id)).toEqual({
      id: first.id,
      first_name: 'Anna',
      last_name: 'Koval',
      email: null,
    });
    expect(entry(second.id)).toEqual({
      id: second.id,
      first_name: 'Olha',
      last_name: 'Koval',
      email,
    });
    expect(response.text).not.toMatch(/phone|\+380|1990-05-04/);
  });

  it('lose the right, but keep the account, and their invites end', async () => {
    const [first, second] = await Promise.all([admin(), admin()]);
    const guest = await person();
    const { token } = await invite(second, guest.email);
    expect((await first.delete(`/admin/admins/${second.id}`)).status).toBe(204);

    const list = (await first.get('/admin/admins')).body as Admin[];
    expect(list.map(({ id }) => id)).not.toContain(second.id);
    expect((await second.get('/users/me')).status).toBe(200);
    expect(answer(await accept(guest, token))).toEqual(NOT_VALID);
    expect(await isAdmin(guest.id)).toBe(false);
    expect((await first.delete(`/admin/admins/${second.id}`)).status).toBe(404);
  });

  it('cannot leave an invite behind while being removed', async () => {
    const [first, second] = await Promise.all([admin(), admin()]);
    const [removed] = await Promise.all([
      first.delete(`/admin/admins/${second.id}`),
      second.post('/admin/invites', { email: uniqueEmail() }),
    ]);
    expect(removed.status).toBe(204);
    expect(await invites({ created_by: second.id, status: 'PENDING' })).toEqual([]);
  });

  it('cannot remove themselves or somebody who is not an admin', async () => {
    const [user, other] = await Promise.all([admin(), person()]);
    expect(answer(await user.delete(`/admin/admins/${user.id}`))).toEqual([409, 'OWN_RECORD']);
    expect(await isAdmin(user.id)).toBe(true);
    expect((await user.delete(`/admin/admins/${other.id}`)).status).toBe(404);
  });
});

describe('creating an invite', () => {
  it('returns the token once and stores only its hash', async () => {
    const user = await admin();
    const email = uniqueEmail();
    const created = await invite(user, email.toUpperCase());
    expect(CreatedAdminInviteSchema.parse(created)).toEqual(created);
    expect(created).toMatchObject({ status: 'PENDING', email });
    const lifetime = Date.parse(created.expires_at) - Date.now();
    expect(lifetime).toBeGreaterThan(48 * HOUR - 60_000);
    expect(lifetime).toBeLessThanOrEqual(48 * HOUR);

    expect(await invites({ email })).toMatchObject([
      { token_hash: hashToken(created.token), created_by: user.id, accepted_by: null },
    ]);
    const [found] = (await api.db.query(
      `SELECT count(*)::int AS count FROM admin_invites AS row
       WHERE row::text LIKE '%' || $1 || '%'`,
      [created.token],
    )) as { count: number }[];
    expect(found?.count).toBe(0);

    const { token, ...visible } = created;
    const response = await user.get('/admin/invites');
    const list = response.body as AdminInviteView[];
    expect(AdminInviteSchema.array().parse(list)).toEqual(list);
    expect(list).toContainEqual(visible);
    expect(response.text).not.toContain(token);
    expect(response.text).not.toContain(hashToken(token));
  });

  it('makes the previous link of the email invalid', async () => {
    const [user, guest] = await Promise.all([admin(), person()]);
    const first = await invite(user, guest.email);
    const second = await invite(user, guest.email);
    expect(answer(await accept(guest, first.token))).toEqual(NOT_VALID);
    expect((await accept(guest, second.token)).status).toBe(204);
    const statuses = (await invites({ email: guest.email })).map((row) => row.status);
    expect(statuses.sort()).toEqual(['ACCEPTED', 'REVOKED']);
  });

  it('leaves one pending invite after two simultaneous ones', async () => {
    const [user, other] = await Promise.all([admin(), admin()]);
    const email = uniqueEmail();
    const responses = await Promise.all(
      [user, other].map((inviter) => inviter.post('/admin/invites', { email })),
    );
    for (const response of responses) {
      if (response.status !== 201) expect(answer(response)).toEqual([409, 'UNIQUE_CONFLICT']);
    }
    expect(responses.map(({ status }) => status)).toContain(201);
    expect(await invites({ email, status: 'PENDING' })).toHaveLength(1);
  });

  it('refuses the email of an admin and anything that is not an email', async () => {
    const [user, other] = await Promise.all([admin(), admin()]);
    // Letter case in the account does not matter either.
    const email = other.email.toUpperCase();
    await api.db.manager.update(User, other.id, { email });
    const refused = await user.post('/admin/invites', { email: other.email });
    expect(answer(refused)).toEqual([409, 'ALREADY_ADMIN']);
    expect(await invites({ email: other.email })).toEqual([]);
    expect((await user.post('/admin/invites', { email: 'anna' })).status).toBe(400);
  });

  it('is possible again after the previous invite has expired', async () => {
    const [user, guest] = await Promise.all([admin(), person()]);
    const { id, token } = await invite(user, guest.email);
    await api.db.manager.update(AdminInvite, id, { expires_at: new Date(Date.now() - 1000) });
    expect(answer(await accept(guest, token))).toEqual(NOT_VALID);
    const list = (await user.get('/admin/invites')).body as AdminInviteView[];
    expect(list.map((item) => item.id)).not.toContain(id);
    expect((await user.delete(`/admin/invites/${id}`)).status).toBe(404);
    await invite(user, guest.email);
    expect((await invites({ id }))[0]?.status).toBe('EXPIRED');
  });
});

describe('revoking an invite', () => {
  it('is open to any admin, once', async () => {
    const [user, other, guest] = await Promise.all([admin(), admin(), person()]);
    const { id, token } = await invite(user, guest.email);
    expect((await other.delete(`/admin/invites/${id}`)).status).toBe(204);
    expect((await other.delete(`/admin/invites/${id}`)).status).toBe(404);
    const preview = await api.send('post', '/admin-invites/preview', { body: { token } });
    expect(answer(preview)).toEqual(NOT_VALID);
    expect(answer(await accept(guest, token))).toEqual(NOT_VALID);
  });
});

describe('POST /admin-invites/preview', () => {
  const preview = (token: string, ip?: string) =>
    api.send('post', '/admin-invites/preview', { body: { token }, ip });

  it('tells only how long the link is valid', async () => {
    const { token, expires_at } = await invite(await admin());
    const response = await preview(token);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ expires_at });
  });

  it('answers 404 for an unknown token and is rate limited', async () => {
    expect((await preview('x'.repeat(43))).status).toBe(404);
    expect((await preview('short')).status).toBe(400);
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await preview('x'.repeat(43), '10.9.9.8')).status);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('POST /admin-invites/accept', () => {
  it('needs an account with the invited email', async () => {
    const [user, stranger] = await Promise.all([admin(), person()]);
    const guest = await person();
    const { id, token } = await invite(user, guest.email);
    const visitor = await api.send('post', '/admin-invites/accept', { body: { token } });
    expect(visitor.status).toBe(401);

    const withoutEmail = await person();
    await api.db.manager.update(User, withoutEmail.id, { email: null });
    for (const other of [stranger, withoutEmail]) {
      const response = await accept(other, token);
      expect(answer(response)).toEqual([409, 'INVITE_OTHER_EMAIL']);
      expect(response.text).not.toContain(guest.email);
      expect(await isAdmin(other.id)).toBe(false);
    }
    expect((await invites({ id }))[0]).toMatchObject({ status: 'PENDING', accepted_by: null });

    await api.db.manager.update(User, guest.id, { email: guest.email.toUpperCase() });
    expect((await accept(guest, token)).status).toBe(204);
    expect(await isAdmin(guest.id)).toBe(true);
    expect((await invites({ id }))[0]).toMatchObject({ status: 'ACCEPTED', accepted_by: guest.id });
    expect(answer(await accept(guest, token))).toEqual(NOT_VALID);
    expect((await accept(guest, 'x'.repeat(43))).status).toBe(404);
  });

  it('works for one of two simultaneous requests', async () => {
    const [user, guest] = await Promise.all([admin(), person()]);
    const { token } = await invite(user, guest.email);
    const responses = await Promise.all([accept(guest, token), accept(guest, token)]);
    expect(responses.map(answer).sort()).toEqual([[204, undefined], NOT_VALID]);
  });

  it('works for an invite of the server command, also when no admin is left', async () => {
    const guest = await person();
    const { token } = await api.app.get(AdminInviteService).create(guest.email, null);
    expect((await accept(guest, token)).status).toBe(204);
    expect(await isAdmin(guest.id)).toBe(true);
  });
});

describe('deleting the account of an admin', () => {
  it('ends the right and the invites, and keeps the decisions', async () => {
    const first = await admin();
    const guest = await person();
    const { token } = await invite(first, guest.email);
    await accept(guest, token);
    // Changed after the invite, so the email of the account no longer matches.
    await api.db.manager.update(User, guest.id, { email: uniqueEmail() });
    const pending = await invite(guest);
    const business = await make.business({ status: 'PUBLISHED' });
    await api.db.manager.insert(ModerationEvent, {
      business_id: business.id,
      admin_id: guest.id,
      action: 'APPROVE',
    });

    expect((await guest.delete('/users/me')).status).toBe(204);
    expect(await api.db.manager.findOneBy(User, { id: guest.id })).toMatchObject({
      is_admin: false,
      email: null,
      deleted_at: expect.any(Date) as Date,
    });
    expect(await api.db.manager.countBy(ModerationEvent, { admin_id: guest.id })).toBe(1);
    expect(await invites({ email: guest.email })).toEqual([]);
    expect((await invites({ id: pending.id }))[0]?.status).toBe('REVOKED');
    const list = (await first.get('/admin/admins')).body as Admin[];
    expect(list.map(({ id }) => id)).not.toContain(guest.id);
  });

  it('removes the account and invites for its email without history', async () => {
    const [first, guest] = await Promise.all([admin(), person()]);
    await invite(first, guest.email);
    expect((await guest.delete('/users/me')).status).toBe(204);
    expect(await invites({ email: guest.email })).toEqual([]);

    const { id } = await invite(first);
    expect((await first.delete('/users/me')).status).toBe(204);
    expect(await api.db.manager.existsBy(User, { id: first.id })).toBe(false);
    expect((await invites({ id }))[0]).toMatchObject({ status: 'REVOKED', created_by: null });
  });
});
