import { Injectable } from '@nestjs/common';
import {
  NOTIFICATION_MAX_ATTEMPTS,
  type NotificationChannel,
  type NotificationTemplate,
  planReminders,
  userDisplayName,
} from '@salonhub/shared';
import { DataSource, type EntityManager, In } from 'typeorm';
import { notFound } from '../common/errors';
import {
  Appointment,
  Business,
  Client,
  Employee,
  Notification,
  ReminderSettings,
  User,
} from '../database/entities';
import { renderNotification, resolveLocale } from './templates';

interface Recipient {
  user: User | null;
  phone: string | null;
  email: string | null;
}

interface Subject {
  appointment: Appointment;
  business: Business;
  client: Client;
}

const payloadOf = ({ appointment, business, client }: Subject) => ({
  business: business.name,
  client: userDisplayName(client),
  starts_at: appointment.starts_at.toISOString(),
  timezone: business.timezone,
});

/** Delivers one message. Throwing marks the attempt as failed. */
export type Sender = (notification: Notification, text: string) => Promise<void>;

/**
 * Writes the outbox. The appointment methods take the caller's transaction, so notifications are
 * planned and cancelled together with the appointment change.
 */
@Injectable()
export class NotificationService {
  constructor(private readonly dataSource: DataSource) {}

  async onBooked(manager: EntityManager, appointment_id: string, now = new Date()): Promise<void> {
    const context = await this.load(manager, appointment_id);
    if (!context) return;
    await this.planClientReminders(manager, context, now);
    await this.notifyStaff(manager, context, 'staff_appointment_created', now);
  }

  /** Also for changed contacts. A message to the staff about the new visit is not lost. */
  async onRescheduled(
    manager: EntityManager,
    appointment_id: string,
    now = new Date(),
  ): Promise<void> {
    const unsent = await manager.findBy(Notification, {
      appointment_id,
      status: 'PENDING',
      template: 'staff_appointment_created',
    });
    await this.cancelPending(manager, appointment_id);
    const context = await this.load(manager, appointment_id);
    if (!context) return;
    await this.planClientReminders(manager, context, now);
    if (!unsent.length) return;
    await manager.insert(
      Notification,
      unsent.map(
        ({ recipient_user_id, recipient_contact, locale, channel, template, planned_at }) => ({
          appointment_id,
          recipient_user_id,
          recipient_contact,
          locale,
          channel,
          template,
          planned_at,
          payload: payloadOf(context),
        }),
      ),
    );
  }

  async onCancelled(
    manager: EntityManager,
    appointment_id: string,
    now = new Date(),
  ): Promise<void> {
    await this.cancelPending(manager, appointment_id);
    const context = await this.load(manager, appointment_id);
    if (context) await this.notifyStaff(manager, context, 'staff_appointment_cancelled', now);
  }

  /**
   * Sends what is due. Each notification is locked while it is delivered, so parallel workers
   * never send the same one, and is retried up to `NOTIFICATION_MAX_ATTEMPTS` times.
   */
  async dispatchDue(send: Sender, now = new Date()): Promise<number> {
    const attempted: string[] = [];
    while (await this.dispatchNext(send, now, attempted));
    return attempted.length;
  }

  private dispatchNext(send: Sender, now: Date, attempted: string[]): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const due = manager
        .createQueryBuilder(Notification, 'notification')
        .where(`notification.status = 'PENDING' AND notification.planned_at <= :now`, { now })
        .orderBy('notification.planned_at')
        .limit(1)
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked');
      if (attempted.length) due.andWhere('notification.id NOT IN (:...attempted)', { attempted });
      const notification = await due.getOne();
      if (!notification) return false;

      attempted.push(notification.id);
      const attempts = notification.attempts + 1;
      try {
        await send(notification, renderNotification(notification));
        await manager.update(Notification, notification.id, {
          status: 'SENT',
          sent_at: now,
          attempts,
          error: null,
        });
      } catch (error) {
        await manager.update(Notification, notification.id, {
          status: attempts >= NOTIFICATION_MAX_ATTEMPTS ? 'FAILED' : 'PENDING',
          attempts,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return true;
    });
  }

  private async cancelPending(manager: EntityManager, appointment_id: string): Promise<void> {
    await manager.update(
      Notification,
      { appointment_id, status: 'PENDING' },
      { status: 'CANCELLED' },
    );
  }

  /** `null` when the business has not configured notifications. */
  private async load(manager: EntityManager, appointment_id: string) {
    const appointment = await manager.findOneBy(Appointment, { id: appointment_id });
    if (!appointment) throw notFound('Appointment');
    const { business_id } = appointment;
    const settings = await manager.findOneBy(ReminderSettings, { business_id });
    if (!settings) return null;
    const business = await manager.findOneByOrFail(Business, { id: business_id });
    const client = await manager.findOneByOrFail(Client, { id: appointment.client_id });
    return { appointment, settings, business, client };
  }

  private async planClientReminders(
    manager: EntityManager,
    context: NonNullable<Awaited<ReturnType<NotificationService['load']>>>,
    now: Date,
  ): Promise<void> {
    const { client, appointment, settings } = context;
    const user = client.user_id ? await manager.findOneBy(User, { id: client.user_id }) : null;
    const recipient = { user, phone: client.phone, email: client.email };
    const rows = planReminders(appointment, settings, now).flatMap(({ channel, planned_at }) =>
      this.build(context, 'appointment_reminder', recipient, channel, planned_at),
    );
    if (rows.length) await manager.insert(Notification, rows);
  }

  private async notifyStaff(
    manager: EntityManager,
    context: NonNullable<Awaited<ReturnType<NotificationService['load']>>>,
    template: NotificationTemplate,
    now: Date,
  ): Promise<void> {
    const { settings } = context;
    if (!settings.copy_to_roles.length) return;
    const staff = await manager.find(Employee, {
      where: {
        business_id: settings.business_id,
        role: In(settings.copy_to_roles),
        is_active: true,
      },
      relations: { user: true },
    });
    const rows = staff.flatMap(({ user = null, phone, email }) =>
      settings.channels.flatMap((channel) =>
        this.build(context, template, { user, phone, email }, channel, now),
      ),
    );
    if (rows.length) await manager.insert(Notification, rows);
  }

  /** Empty when the recipient cannot be reached through the channel. */
  private build(
    context: Subject,
    template: NotificationTemplate,
    { user, phone, email }: Recipient,
    channel: NotificationChannel,
    planned_at: Date,
  ): Partial<Notification>[] {
    const contact = {
      PUSH: null,
      SMS: phone ?? user?.phone ?? null,
      EMAIL: email ?? user?.email ?? null,
    }[channel];
    if (channel === 'PUSH' ? !user : !contact) return [];
    return [
      {
        appointment_id: context.appointment.id,
        recipient_user_id: user?.id ?? null,
        recipient_contact: contact,
        locale: resolveLocale(user?.locale),
        channel,
        template,
        payload: payloadOf(context),
        planned_at,
      },
    ];
  }
}
