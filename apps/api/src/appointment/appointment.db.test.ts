import { AppointmentSchema } from '@salonhub/shared';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { BusinessAccessService } from '../business/business-access.service';
import { ClientService } from '../client/client.service';
import { toConflict } from '../common/filters/database-exception.filter';
import { Appointment, Client, Employee, Procedure, type User } from '../database/entities';
import { NotificationService } from '../notification/notification.service';
import { connect, expectSqlState, uniquePhone, uniqueSlug } from '../test/database';
import { factories } from '../test/factories';

let db: DataSource;
const make = factories(() => db);
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db?.destroy());

describe('creator of a visit', () => {
  it('may be missing only when it was booked online', async () => {
    const salon = await make.salon();
    const at = '2026-03-02T10:00:00Z';
    await expectSqlState(make.appointment(salon, at, { created_by: null }), '23514');
    await make.appointment(salon, at, { created_by: null, source: 'ONLINE' });
  });
});

describe('no double booking', () => {
  it('refuses overlaps up to the end of the buffer', async () => {
    const salon = await make.salon();
    // 10:00–11:00, buffer to 11:10.
    const first = await make.appointment(salon, '2026-03-02T10:00:00Z');
    await expectSqlState(make.appointment(salon, '2026-03-02T11:05:00Z'), '23P01');
    await make.appointment(salon, '2026-03-02T11:10:00Z');

    // Another employee is free at the same time.
    const employee = await make.employee(salon.business.id);
    await make.appointment({ ...salon, employee }, '2026-03-02T10:00:00Z');

    await db.manager.update(Appointment, first.id, { status: 'CANCELLED' });
    await make.appointment(salon, '2026-03-02T10:00:00Z');
  });

  it('keeps the time of completed visits and no-shows', async () => {
    const salon = await make.salon();
    await make.appointment(salon, '2026-03-02T10:00:00Z', { status: 'NO_SHOW' });
    await make.appointment(salon, '2026-03-02T12:00:00Z', { status: 'COMPLETED' });
    await expectSqlState(make.appointment(salon, '2026-03-02T10:30:00Z'), '23P01');
    await expectSqlState(make.appointment(salon, '2026-03-02T12:30:00Z'), '23P01');
  });

  it('lets exactly one of two concurrent bookings win', async () => {
    const salon = await make.salon();
    const { id, ...existing } = await make.appointment(salon, '2026-03-05T10:00:00Z');
    expect(id).toBeTruthy();
    const slot = {
      ...existing,
      starts_at: new Date('2026-03-02T10:00:00Z'),
      ends_at: new Date('2026-03-02T11:00:00Z'),
      buffer_end_at: new Date('2026-03-02T11:10:00Z'),
    };
    // Both transactions stay open after inserting, so they really compete.
    const book = () =>
      db.transaction(async (manager) => {
        await manager.insert(Appointment, slot);
        await manager.query('SELECT pg_sleep(0.1)');
      });
    const results = await Promise.allSettled([book(), book()]);
    const failed = results.filter((result) => result.status === 'rejected');
    expect(failed).toHaveLength(1);
    expect(toConflict(failed[0]!.reason)?.getStatus()).toBe(409);
  });

  it('never ends a race for one slot with a deadlock', async () => {
    const salon = await make.salon();
    const { id, ...existing } = await make.appointment(salon, '2026-03-05T10:00:00Z');
    expect(id).toBeTruthy();
    const outcomes: unknown[] = [];
    for (let round = 0; round < 40; round++) {
      const starts_at = new Date(Date.UTC(2026, 3, 1 + round, 10));
      const slot = {
        ...existing,
        starts_at,
        ends_at: new Date(starts_at.getTime() + 60 * 60_000),
        buffer_end_at: new Date(starts_at.getTime() + 70 * 60_000),
      };
      const results = await Promise.allSettled(
        Array.from({ length: 5 }, () => db.manager.insert(Appointment, { ...slot })),
      );
      const codes = results.map((result) =>
        result.status === 'fulfilled' ? 'booked' : result.reason.driverError.code,
      );
      outcomes.push(codes.sort());
    }
    expect(outcomes).toEqual(outcomes.map(() => ['23P01', '23P01', '23P01', '23P01', 'booked']));
  });
});

describe('appointment rows', () => {
  it('satisfy the contract and keep their price', async () => {
    const salon = await make.salon();
    const { id } = await make.appointment(salon, '2026-03-02T10:00:00Z');
    await db.manager.update(Procedure, salon.procedure.id, { price: 1, duration_min: 5 });
    const stored = await db.manager.findOneByOrFail(Appointment, { id });
    expect(AppointmentSchema.parse(JSON.parse(JSON.stringify(stored)))).toMatchObject({
      price: 80000,
      duration_min: 60,
      ends_at: '2026-03-02T11:00:00.000Z',
    });
  });

  it('reject inverted times', async () => {
    const salon = await make.salon();
    const ends_at = new Date('2026-03-02T09:00:00Z');
    await expectSqlState(make.appointment(salon, '2026-03-02T10:00:00Z', { ends_at }), '23514');
  });

  it('block deletion of what they reference', async () => {
    const salon = await make.salon();
    await make.appointment(salon, '2026-03-02T10:00:00Z');
    await expectSqlState(db.manager.delete(Employee, salon.employee.id), '23503');
    await expectSqlState(db.manager.delete(Client, salon.client.id), '23503');
    await expectSqlState(db.manager.delete(Procedure, salon.procedure.id), '23503');
    await expectSqlState(db.manager.delete('businesses', salon.business.id), '23503');
  });
});

describe('clients', () => {
  const service = () =>
    new ClientService(db, new BusinessAccessService(db), new NotificationService(db));
  const contact = () => ({ phone: uniquePhone(), email: `${uniqueSlug('client')}@example.com` });

  it('have a unique phone and email per business', async () => {
    const [a, b] = await Promise.all([make.business(), make.business()]);
    const { phone, email } = contact();
    await make.client(a.id, { phone, email });
    await expectSqlState(make.client(a.id, { phone }), '23505');
    await expectSqlState(make.client(a.id, { email: email.toUpperCase() }), '23505');
    await make.client(b.id, { phone, email });
    await make.client(a.id);
    await make.client(a.id);
  });

  it('are matched by user, then phone, then email, else created', async () => {
    const business_id = (await make.business()).id;
    // The search locks the record, so it needs a transaction.
    const resolve = async (user: User, id = business_id) =>
      (await db.transaction((manager) => service().findOrCreateForUser(manager, id, user)))!;

    const newcomer = await make.user(contact());
    const created = await resolve(newcomer);
    expect(created).toMatchObject({
      user_id: newcomer.id,
      first_name: 'Anna',
      last_name: 'Koval',
      phone: newcomer.phone,
    });
    expect((await resolve(newcomer)).id).toBe(created.id);

    const known = contact();
    const byPhone = await make.client(business_id, { phone: known.phone });
    const byEmail = await make.client(business_id, { email: known.email });
    const phoneUser = await make.user(known);
    expect(await resolve(phoneUser)).toMatchObject({ id: byPhone.id, user_id: phoneUser.id });
    expect(await db.manager.findOneBy(Client, { id: byPhone.id })).toMatchObject({
      user_id: phoneUser.id,
    });

    // The same person has a separate record in another business.
    const other = await resolve(newcomer, (await make.business()).id);
    expect(other.id).not.toBe(created.id);
    expect(await db.manager.findOneBy(Client, { id: byEmail.id })).toMatchObject({ user_id: null });
  });

  it("never hand another account's record to a user", async () => {
    const business_id = (await make.business()).id;
    const { phone } = contact();
    const taken = await make.client(business_id, { phone, user_id: (await make.user()).id });
    const user = await make.user({ phone });
    const client = await db.transaction((manager) =>
      service().findOrCreateForUser(manager, business_id, user),
    );
    expect(client!.id).not.toBe(taken.id);
    expect(client!.phone).toBeNull();
  });

  it('are left alone when they were deleted at this moment', async () => {
    const business_id = (await make.business()).id;
    const { phone } = contact();
    const { id } = await make.client(business_id, { phone });
    const user = await make.user({ phone });
    const found = db.transaction(async (manager) => {
      // Has seen the client before the deletion.
      const seen = await manager.findOneByOrFail(Client, { id });
      vi.spyOn(manager, 'findOneBy').mockResolvedValueOnce(seen);
      await db.manager.update(Client, id, { phone: null, deleted_at: new Date() });
      return service().findOrCreateForUser(manager, business_id, user);
    });
    expect(await found).toBeNull();
  });

  it('cannot keep or get personal data once they are deleted', async () => {
    const business_id = (await make.business()).id;
    const deleted_at = new Date();
    await expectSqlState(make.client(business_id, { ...contact(), deleted_at }), '23514');
    const { id } = await make.client(business_id, { deleted_at });
    for (const column of ['phone', 'email', 'notes']) {
      await expectSqlState(
        db.query(`UPDATE clients SET ${column} = '+380501234567' WHERE id = $1`, [id]),
        '23514',
      );
    }
    const user_id = (await make.user()).id;
    await expectSqlState(db.manager.update(Client, id, { user_id }), '23514');
  });
});
