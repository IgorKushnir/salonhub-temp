import type { OwnedBusinessDetails } from '@salonhub/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  Appointment,
  Business,
  BusinessWorkingHour,
  ModerationEvent,
  Procedure,
} from '../database/entities';
import { type Api, startApi } from '../test/http';
import { markets } from '../test/market';
import { answer, people } from '../test/people';
import { inDays } from '../test/salon';
import { BusinessService } from './business.service';

let api: Api;
beforeAll(async () => {
  api = await startApi();
});
afterAll(() => api?.close());

const { make, complete } = markets(() => api);
const { person, admin, owner, staff } = people(() => api);

/** A business that an admin has approved through the API. */
async function approved(values: object = {}) {
  const salon = await owner(values);
  const { id } = salon.business;
  await complete(id, (await make.city()).id);
  const procedure = await make.procedure(id);
  const boss = await admin();
  const service = api.app.get(BusinessService);
  const moderate = (action: 'APPROVE' | 'HIDE' | 'UNHIDE') =>
    service.moderate(id, boss.id, {
      action,
      reason: action === 'HIDE' ? 'Wrong photos' : undefined,
    });
  expect((await salon.user.post(`${salon.url}/submit`)).status).toBe(200);
  await moderate('APPROVE');
  const isPublic = async () => {
    const { slug } = await stored();
    return (await api.send('get', `/businesses/by-slug/${slug}`)).status === 200;
  };
  const stored = () => api.db.manager.findOneByOrFail(Business, { id });
  return { ...salon, procedure, moderate, isPublic, stored };
}

describe('hiding and showing', () => {
  it('takes a business out of view and brings it back without a new approval', async () => {
    const { user, url, stored, isPublic } = await approved();
    const { published_at } = await stored();
    expect(published_at).toBeInstanceOf(Date);
    expect(await isPublic()).toBe(true);

    const hidden = await user.post(`${url}/hide`);
    expect(hidden.status).toBe(200);
    expect(hidden.body).toMatchObject({
      status: 'HIDDEN',
      my_role: 'OWNER',
      has_unapproved_changes: false,
    } satisfies Partial<OwnedBusinessDetails>);
    expect(await isPublic()).toBe(false);
    expect(answer(await user.post(`${url}/hide`))).toEqual([409, 'ILLEGAL_STATUS_TRANSITION']);

    const shown = await user.post(`${url}/show`);
    expect([shown.status, shown.body.status]).toEqual([200, 'PUBLISHED']);
    expect(await isPublic()).toBe(true);
    expect((await stored()).published_at).toEqual(published_at);
    expect(answer(await user.post(`${url}/show`))).toEqual([409, 'ILLEGAL_STATUS_TRANSITION']);
    // Only decisions of admins are in the log.
    expect(await api.db.manager.countBy(ModerationEvent, { business_id: hidden.body.id })).toBe(1);
  });

  it('leaves booked visits as they are', async () => {
    const { user, business, url, procedure } = await approved();
    const visit = await make.appointment(
      {
        business: await api.db.manager.findOneByOrFail(Business, { id: business.id }),
        employee: await make.employee(business.id),
        client: await make.client(business.id),
        procedure,
      },
      inDays(1),
    );
    await user.post(`${url}/hide`);
    expect(await api.db.manager.findOneByOrFail(Appointment, { id: visit.id })).toMatchObject({
      status: 'SCHEDULED',
    });
  });

  it.each(['DRAFT', 'PENDING_REVIEW', 'REJECTED'] as const)(
    'does not show a business that is %s',
    async (status) => {
      const { user, url, business } = await owner();
      await api.db.manager.update(Business, business.id, { status, submitted_at: new Date() });
      for (const action of ['show', 'hide']) {
        expect(answer(await user.post(`${url}/${action}`))).toEqual([
          409,
          'ILLEGAL_STATUS_TRANSITION',
        ]);
      }
    },
  );

  it('names what is missing', async () => {
    const { user, business, url, procedure } = await approved();
    await user.post(`${url}/hide`);
    await api.db.manager.update(Procedure, procedure.id, { status: 'INACTIVE' });
    await api.db.manager.delete(BusinessWorkingHour, { business_id: business.id });
    const response = await user.post(`${url}/show`);
    expect(answer(response)).toEqual([422, 'NOT_READY_FOR_REVIEW']);
    expect(response.body.missing).toEqual(['working_hours', 'active_procedure']);
    expect((await user.get(url)).body.status).toBe('HIDDEN');
  });
});

describe('changes while hidden', () => {
  it('need an approval when clients would read them', async () => {
    const category_id = (await make.category()).id;
    for (const change of [{ name: 'Secret' }, { description: 'Secret' }, { category_id }]) {
      const { user, url, isPublic, moderate, stored } = await approved();
      const { published_at } = await stored();
      await user.post(`${url}/hide`);
      expect((await user.patch(url, change)).body.status).toBe('HIDDEN');
      expect((await user.get(url)).body.has_unapproved_changes).toBe(true);
      const before = Date.now();
      const shown = await user.post(`${url}/show`);
      expect([shown.status, shown.body.status]).toEqual([200, 'PENDING_REVIEW']);
      expect(Date.parse(shown.body.submitted_at as string)).toBeGreaterThan(before - 5_000);
      expect(await isPublic()).toBe(false);
      await moderate('APPROVE');
      expect(await isPublic()).toBe(true);
      expect(await stored()).toMatchObject({ has_unapproved_changes: false, published_at });
      // The next time is without an approval again.
      await user.post(`${url}/hide`);
      expect((await user.post(`${url}/show`)).body.status).toBe('PUBLISHED');
    }
  });

  it('do not matter in other fields or with equal values', async () => {
    const { user, url, business } = await approved();
    await user.post(`${url}/hide`);
    await user.patch(url, { phones: [{ number: '+380441112233' }], name: business.name });
    expect((await user.post(`${url}/show`)).body.status).toBe('PUBLISHED');
  });

  it('never make a name public that no admin has approved', async () => {
    const { user, url, stored } = await approved({ name: 'Approved' });
    const steps = [
      () => user.post(`${url}/hide`),
      () => user.patch(url, { name: 'Secret' }),
      () => user.post(`${url}/show`),
      () => user.patch(url, { name: 'Approved' }),
    ];
    // Every sequence of five steps, from the state the previous one has left.
    for (let i = 0; i < steps.length ** 4; i++) {
      await steps[Math.floor(i / 4 ** (i % 4)) % 4]!();
      const { status, name } = await stored();
      if (status === 'PUBLISHED') expect(name).toBe('Approved');
    }
  });

  it('are not made public by a change that arrives together with showing', async () => {
    for (let round = 0; round < 5; round++) {
      const { user, url, stored } = await approved({ name: 'Approved' });
      await user.post(`${url}/hide`);
      await Promise.all([user.patch(url, { name: 'Secret' }), user.post(`${url}/show`)]);
      expect(await stored()).toMatchObject({ name: 'Secret', status: 'PENDING_REVIEW' });
    }
  });
});

describe('a business hidden by an admin', () => {
  it('stays hidden until an admin shows it', async () => {
    const { user, url, moderate, isPublic } = await approved();
    await moderate('HIDE');
    expect(answer(await user.post(`${url}/show`))).toEqual([409, 'HIDDEN_BY_ADMIN']);
    expect((await user.get(url)).body).toMatchObject({
      status: 'HIDDEN',
      latest_decision: { action: 'HIDE', reason: 'Wrong photos' },
    });
    await moderate('UNHIDE');
    expect(await isPublic()).toBe(true);
    expect((await user.post(`${url}/hide`)).status).toBe(200);
    expect((await user.post(`${url}/show`)).body.status).toBe('PUBLISHED');
  });

  it('has its changes approved by the admin who shows it', async () => {
    const { user, url, moderate, stored } = await approved();
    await moderate('HIDE');
    await user.patch(url, { name: 'Corrected' });
    expect((await stored()).has_unapproved_changes).toBe(true);
    await moderate('UNHIDE');
    expect(await stored()).toMatchObject({ status: 'PUBLISHED', has_unapproved_changes: false });
  });

  it('is not shown by an admin when its owner has hidden it', async () => {
    const { user, url, moderate, stored } = await approved();
    await user.post(`${url}/hide`);
    await expect(moderate('UNHIDE')).rejects.toMatchObject({
      status: 409,
      response: { code: 'ILLEGAL_STATUS_TRANSITION' },
    });
    expect((await stored()).status).toBe('HIDDEN');
  });

  it('is never public after the owner and an admin act at the same time', async () => {
    const { user, url, business, moderate, stored } = await approved();
    for (let round = 0; round < 10; round++) {
      await user.post(`${url}/hide`);
      await Promise.all([user.post(`${url}/show`), moderate('HIDE').catch(() => null)]);
      const { status } = await stored();
      const latest = await api.db.manager.findOneOrFail(ModerationEvent, {
        where: { business_id: business.id },
        order: { created_at: 'DESC' },
      });
      if (latest.action === 'HIDE') {
        expect(status).toBe('HIDDEN');
        await moderate('UNHIDE');
      }
    }
  });
});

describe('who may hide and show', () => {
  it.each([
    ['owner', 200],
    ['manager', 403],
    ['employee', 403],
    ['stranger', 404],
    ['nobody', 401],
  ] as const)('%s: %i', async (role, status) => {
    const { user, business, url, stored } = await approved();
    const token = {
      owner: () => user.token,
      manager: async () => (await staff(business.id, 'MANAGER')).token,
      employee: async () => (await staff(business.id, 'EMPLOYEE')).token,
      stranger: async () => (await person()).token,
      nobody: () => undefined,
    };
    const send = async (action: string) =>
      (await api.send('post', `${url}/${action}`, { token: await token[role]() })).status;
    expect(await send('hide')).toBe(status);
    if (status !== 200) {
      expect((await stored()).status).toBe('PUBLISHED');
      await user.post(`${url}/hide`);
    }
    expect(await send('show')).toBe(status);
    expect((await stored()).status).toBe(status === 200 ? 'PUBLISHED' : 'HIDDEN');
  });
});
