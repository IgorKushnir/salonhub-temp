import { NOTIFICATION_MAX_ATTEMPTS, NotificationSchema } from '@salonhub/shared';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Appointment, Notification, ReminderSettings, User } from '../database/entities';
import { connect, uniquePhone } from '../test/database';
import { factories } from '../test/factories';
import { createService } from '../test/services';
import { NotificationService } from './notification.service';

let db: DataSource;
const make = factories(() => db);
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db?.destroy());
const service = () => createService(db, NotificationService);

const NOW = new Date('2026-03-01T08:00:00Z');
const START = '2026-03-10T08:00:00Z';

/** A booked appointment of a business that reminds by push a day and two hours before. */
async function booked(settings: Partial<ReminderSettings> = {}, starts_at = START) {
  const salon = await make.salon();
  await db.manager.insert(ReminderSettings, {
    business_id: salon.business.id,
    offsets: [1440, 120],
    channels: ['PUSH'],
    copy_to_roles: [],
    ...settings,
  });
  const appointment = await make.appointment(salon, starts_at);
  await service().onBooked(db.manager, appointment.id, NOW);
  const rows = (where: Partial<Notification> = {}) =>
    db.manager.find(Notification, {
      where: { appointment_id: appointment.id, ...where } as object,
      order: { planned_at: 'ASC' },
    });
  return { ...salon, appointment, rows };
}

describe('planning', () => {
  it('creates a reminder per offset and channel', async () => {
    const { rows, user } = await booked();
    const planned = await rows();
    expect(planned.map((row) => row.planned_at.toISOString())).toEqual([
      '2026-03-09T08:00:00.000Z',
      '2026-03-10T06:00:00.000Z',
    ]);
    for (const row of planned) {
      expect(row).toMatchObject({ status: 'PENDING', recipient_user_id: user.id, channel: 'PUSH' });
      NotificationSchema.parse(JSON.parse(JSON.stringify(row)));
    }
  });

  it('skips past offsets and channels the client cannot be reached by', async () => {
    const soon = await booked({}, '2026-03-01T09:00:00Z');
    expect(await soon.rows()).toEqual([]);
    const { rows, user } = await booked({ channels: ['SMS', 'EMAIL'], offsets: [120] });
    expect(await rows()).toEqual([
      expect.objectContaining({ channel: 'EMAIL', recipient_contact: user.email }),
    ]);
  });

  it('cancels pending reminders with the appointment and tells the managers', async () => {
    const { rows, appointment, business } = await booked({ copy_to_roles: ['MANAGER'] });
    const managers = await Promise.all(
      [0, 1].map(async () => {
        const user = await make.user({ locale: 'ua' });
        await make.employee(business.id, { role: 'MANAGER', user_id: user.id });
        return user.id;
      }),
    );
    // Someone who was switched off gets no messages.
    const former = await make.user();
    await make.employee(business.id, { role: 'MANAGER', user_id: former.id, is_active: false });
    await db.manager.update(Appointment, appointment.id, { status: 'CANCELLED' });
    await service().onCancelled(db.manager, appointment.id, NOW);
    expect(await rows({ status: 'CANCELLED' })).toHaveLength(2);
    const copies = await rows({ status: 'PENDING' });
    expect(copies.map((row) => row.recipient_user_id).sort()).toEqual(managers.sort());
    for (const copy of copies) {
      expect(copy).toMatchObject({ template: 'staff_appointment_cancelled', locale: 'ua' });
    }
  });

  it('still tells the managers about a new visit that was changed before the message was sent', async () => {
    const salon = await booked();
    const user = await make.user();
    await make.employee(salon.business.id, { role: 'MANAGER', user_id: user.id });
    await db.manager.update(
      ReminderSettings,
      { business_id: salon.business.id },
      { copy_to_roles: ['MANAGER'], offsets: [] },
    );
    await service().onBooked(db.manager, salon.appointment.id, NOW);
    await db.manager.update(Appointment, salon.appointment.id, {
      starts_at: new Date('2026-03-12T08:00:00Z'),
      ends_at: new Date('2026-03-12T09:00:00Z'),
      buffer_end_at: new Date('2026-03-12T09:10:00Z'),
    });
    await service().onRescheduled(db.manager, salon.appointment.id, NOW);
    expect(await salon.rows({ status: 'PENDING' })).toEqual([
      expect.objectContaining({
        template: 'staff_appointment_created',
        recipient_user_id: user.id,
        payload: expect.objectContaining({ starts_at: '2026-03-12T08:00:00.000Z' }),
      }),
    ]);
  });

  it('plans again after rescheduling', async () => {
    const { rows, appointment } = await booked({ offsets: [120] });
    await db.manager.update(Appointment, appointment.id, {
      starts_at: new Date('2026-03-12T08:00:00Z'),
      ends_at: new Date('2026-03-12T09:00:00Z'),
      buffer_end_at: new Date('2026-03-12T09:10:00Z'),
    });
    await service().onRescheduled(db.manager, appointment.id, NOW);
    expect((await rows()).map((row) => [row.status, row.planned_at.toISOString()])).toEqual([
      ['CANCELLED', '2026-03-10T06:00:00.000Z'],
      ['PENDING', '2026-03-12T06:00:00.000Z'],
    ]);
  });
});

describe('delivery', () => {
  // Other tests plan for 2026, so everything due in 2020 belongs to this block.
  const due = new Date('2020-01-01T00:00:00Z');
  const queue = (user: User) =>
    db.manager.save(
      db.manager.create(Notification, {
        recipient_user_id: user.id,
        locale: user.locale,
        channel: 'PUSH',
        template: 'appointment_reminder',
        payload: { business: 'Nails', starts_at: START, timezone: 'Europe/Kyiv' },
        planned_at: due,
      }),
    );
  const read = (id: string) => db.manager.findOneByOrFail(Notification, { id });

  it('sends once, in the language of the recipient', async () => {
    const { id } = await queue(await make.user({ locale: 'ua', phone: uniquePhone() }));
    const sent: string[] = [];
    const send = async (_: Notification, text: string) => void sent.push(text);
    // Parallel workers skip each other's locked rows.
    await Promise.all([service().dispatchDue(send, due), service().dispatchDue(send, due)]);
    await service().dispatchDue(send, due);
    expect(sent).toEqual([expect.stringContaining('Нагадування')]);
    expect(await read(id)).toMatchObject({ status: 'SENT', sent_at: due, attempts: 1 });
  });

  it('gives up after the retry limit', async () => {
    const { id } = await queue(await make.user());
    const send = () => Promise.reject(new Error('Provider is down'));
    for (let attempt = 1; attempt < NOTIFICATION_MAX_ATTEMPTS; attempt++) {
      await service().dispatchDue(send, due);
      expect(await read(id)).toMatchObject({ status: 'PENDING', attempts: attempt });
    }
    await service().dispatchDue(send, due);
    expect(await read(id)).toMatchObject({ status: 'FAILED', error: 'Provider is down' });
    expect(await service().dispatchDue(send, due)).toBe(0);
  });
});
