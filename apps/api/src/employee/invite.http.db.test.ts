import { type CreatedInvite, CreatedInviteSchema, type StaffEmployee } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashToken } from '../common/crypto/hash';
import { Employee, EmployeeInvite, ModerationEvent } from '../database/entities';
import { factories } from '../test/factories';
import { type Api, startApi } from '../test/http';
import { answer, people } from '../test/people';

let api: Api;
const make = factories(() => api.db);
const { owner, person } = people(() => api);
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const DAY = 86_400_000;

async function invited(values: Partial<Employee> = {}) {
  const { user, business, url } = await owner();
  const employee = await make.employee(business.id, { email: 'olha@example.com', ...values });
  const address = `${url}/employees/${employee.id}`;
  const invite = async () => {
    const response = await user.post(`${address}/invite`);
    expect(response.status).toBe(201);
    return response.body as CreatedInvite;
  };
  const status = async () => ((await user.get(address)).body as StaffEmployee).invite?.status;
  return { user, business, employee, url: address, invite, status };
}
const rows = (employee_id: string) => api.db.manager.findBy(EmployeeInvite, { employee_id });
const NOT_VALID = [409, 'INVITE_NOT_VALID'];

describe('creating an invite', () => {
  it('returns the token once and stores only its hash', async () => {
    const { user, employee, url, invite } = await invited();
    const created = await invite();
    expect(CreatedInviteSchema.parse(created)).toEqual(created);
    expect(created).toMatchObject({ status: 'PENDING', email: 'olha@example.com' });
    expect(Date.parse(created.expires_at) - Date.now()).toBeGreaterThan(7 * DAY - 60_000);
    expect(Date.parse(created.expires_at) - Date.now()).toBeLessThanOrEqual(7 * DAY);

    expect(await rows(employee.id)).toMatchObject([{ token_hash: hashToken(created.token) }]);
    const [found] = (await api.db.query(
      `SELECT count(*)::int AS count FROM employee_invites AS row
       WHERE row::text LIKE '%' || $1 || '%'`,
      [created.token],
    )) as { count: number }[];
    expect(found?.count).toBe(0);
    const { token, ...visible } = created;
    const response = await user.get(url);
    expect(response.body.invite).toEqual(visible);
    expect(JSON.stringify(response.body)).not.toContain(token);
    expect(JSON.stringify(response.body)).not.toContain(hashToken(token));
  });

  it('refuses an employee who joined, is inactive or has no email', async () => {
    const joined = await invited({ user_id: (await make.user()).id });
    const inactive = await invited({ is_active: false });
    const unreachable = await invited({ email: null });
    const attempt = async ({ user, url, employee }: typeof joined) => {
      const response = await user.post(`${url}/invite`);
      expect(await rows(employee.id)).toEqual([]);
      return answer(response);
    };
    expect(await attempt(joined)).toEqual([409, 'EMPLOYEE_HAS_ACCOUNT']);
    expect(await attempt(inactive)).toEqual([409, 'EMPLOYEE_INACTIVE']);
    expect(await attempt(unreachable)).toEqual([422, 'EMPLOYEE_EMAIL_REQUIRED']);
  });

  it('makes the previous link invalid', async () => {
    const { employee, invite } = await invited();
    const [first, second] = [await invite(), await invite()];
    const guest = await person();
    expect(answer(await guest.post('/invites/accept', { token: first.token }))).toEqual(NOT_VALID);
    expect((await guest.post('/invites/accept', { token: second.token })).status).toBe(200);
    expect((await rows(employee.id)).map((row) => row.status).sort()).toEqual([
      'ACCEPTED',
      'REVOKED',
    ]);
  });

  it('leaves one pending invite after two simultaneous ones', async () => {
    const { employee, invite } = await invited();
    await Promise.all([invite(), invite()]);
    const statuses = (await rows(employee.id)).map((row) => row.status);
    expect(statuses.sort()).toEqual(['PENDING', 'REVOKED']);
  });

  it('marks an old invite as expired, also before a new one', async () => {
    const { employee, url, user, invite, status } = await invited();
    const { token } = await invite();
    const past = { expires_at: new Date(Date.now() - 1000) };
    await api.db.manager.update(EmployeeInvite, { employee_id: employee.id }, past);
    expect(await status()).toBe('EXPIRED');
    expect(answer(await (await person()).post('/invites/accept', { token }))).toEqual(NOT_VALID);
    expect((await user.delete(`${url}/invite`)).status).toBe(404);
    await invite();
    expect((await rows(employee.id)).map((row) => row.status).sort()).toEqual([
      'EXPIRED',
      'PENDING',
    ]);
    expect(await status()).toBe('PENDING');
  });

  it('can be revoked once', async () => {
    const { user, url, invite, status } = await invited();
    expect((await user.delete(`${url}/invite`)).status).toBe(404);
    const { token } = await invite();
    expect((await user.delete(`${url}/invite`)).status).toBe(204);
    expect(await status()).toBe('REVOKED');
    expect((await user.delete(`${url}/invite`)).status).toBe(404);
    expect(answer(await (await person()).post('/invites/accept', { token }))).toEqual(NOT_VALID);
  });
});

describe('POST /invites/preview', () => {
  it('shows the business, the role and the invited email without signing in', async () => {
    const { user, business, employee, url, invite } = await invited({ role: 'MANAGER' });
    const { token } = await invite();
    const preview = () => api.send('post', '/invites/preview', { body: { token } });
    const response = await preview();
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      business_name: business.name,
      role: 'MANAGER',
      email: 'olha@example.com',
    });
    expect((await rows(employee.id))[0]?.status).toBe('PENDING');
    await user.delete(`${url}/invite`);
    expect(answer(await preview())).toEqual(NOT_VALID);
  });

  it('answers 404 for an unknown token and is rate limited', async () => {
    const send = (token: string, ip?: string) =>
      api.send('post', '/invites/preview', { body: { token }, ip });
    expect((await send('x'.repeat(43))).status).toBe(404);
    expect((await send('short')).status).toBe(400);
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await send('x'.repeat(43), '10.9.9.9')).status);
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('POST /invites/accept', () => {
  it('links the signed-in user once', async () => {
    const { user, business, employee, invite, url } = await invited({ role: 'MANAGER' });
    const { token } = await invite();
    const accept = (visitor?: string) =>
      api.send('post', '/invites/accept', { body: { token }, token: visitor });
    expect((await accept()).status).toBe(401);

    const guest = await person();
    const response = await accept(guest.token);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ business_id: business.id });
    expect((await guest.get('/businesses/working')).body).toMatchObject([
      { id: business.id, role: 'MANAGER' },
    ]);
    expect((await guest.get('/businesses/mine')).body.items).toEqual([]);
    expect((await user.get(url)).body).toMatchObject({
      user_id: guest.id,
      invite: { status: 'ACCEPTED' },
    });
    expect(answer(await accept((await person()).token))).toEqual(NOT_VALID);
    expect((await api.db.manager.findOneBy(Employee, { id: employee.id }))?.user_id).toBe(guest.id);
    const unknown = await guest.post('/invites/accept', { token: 'x'.repeat(43) });
    expect(unknown.status).toBe(404);
  });

  it('links one of two people who accept at once', async () => {
    const { employee, invite } = await invited();
    const { token } = await invite();
    const guests = await Promise.all([person(), person()]);
    const responses = await Promise.all(
      guests.map((guest) => guest.post('/invites/accept', { token })),
    );
    expect(responses.map(answer).sort()).toEqual([[200, undefined], NOT_VALID]);
    const winner = guests[responses.findIndex((response) => response.status === 200)]!;
    expect((await api.db.manager.findOneBy(Employee, { id: employee.id }))?.user_id).toBe(
      winner.id,
    );
  });

  it('refuses somebody who already works there and keeps the invite', async () => {
    const { user, business, employee, invite, status } = await invited();
    const { token } = await invite();
    const ALREADY = [409, 'ALREADY_EMPLOYEE'];
    expect(answer(await user.post('/invites/accept', { token }))).toEqual(ALREADY);
    expect(await status()).toBe('PENDING');

    // One person with two links of the same business at the same moment.
    const second = await make.employee(business.id, { email: 'olha@example.com' });
    const other = await user.post(`/businesses/${business.id}/employees/${second.id}/invite`);
    const guest = await person();
    const responses = await Promise.all(
      [token, other.body.token as string].map((value) =>
        guest.post('/invites/accept', { token: value }),
      ),
    );
    expect(responses.map(answer).sort()).toEqual([[200, undefined], ALREADY]);
    const linked = { business_id: business.id, user_id: guest.id };
    expect(await api.db.manager.countBy(Employee, linked)).toBe(1);
    expect(employee.user_id).toBeNull();
  });

  it('does not work for a deleted business', async () => {
    const { user, business, invite, employee } = await invited();
    const { token } = await invite();
    await api.db.manager.insert(ModerationEvent, {
      business_id: business.id,
      admin_id: user.id,
      action: 'APPROVE',
    });
    expect((await user.delete(`/businesses/${business.id}`)).status).toBe(204);
    // Even if the invite had stayed pending.
    await api.db.manager.update(
      EmployeeInvite,
      { employee_id: employee.id },
      { status: 'PENDING' },
    );
    expect(answer(await (await person()).post('/invites/accept', { token }))).toEqual(NOT_VALID);
  });
});
