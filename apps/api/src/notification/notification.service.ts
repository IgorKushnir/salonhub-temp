import { Injectable } from '@nestjs/common';
import {
  NOTIFICATION_MAX_ATTEMPTS,
  type NotificationChannel,
  type NotificationTemplate,
  planReminders,
  userDisplayName,
} from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { AppointmentRepository } from '../appointment/appointment.repository';
import { BusinessRepository } from '../business/business.repository';
import { ClientRepository } from '../client/client.repository';
import { notFound } from '../common/errors';
import { Notification } from '../database/entities';
import { EmployeeRepository } from '../employee/employee.repository';
import { ReminderSettingsRepository } from '../reminder/reminder-settings.repository';
import { UserRepository } from '../user/user.repository';
import { NotificationRepository } from './notification.repository';
import { renderNotification, resolveLocale } from './templates';
import type {
  NotificationContext,
  NotificationRecipient,
  NotificationSubject,
  Sender,
} from './types/notification.types';

const payloadOf = ({ appointment, business, client }: NotificationSubject) => ({
  business: business.name,
  client: userDisplayName(client),
  starts_at: appointment.starts_at.toISOString(),
  timezone: business.timezone,
});

/**
 * Writes the outbox. The appointment methods take the caller's transaction, so notifications are
 * planned and cancelled together with the appointment change.
 */
@Injectable()
export class NotificationService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly notificationRepository: NotificationRepository,
    private readonly appointmentRepository: AppointmentRepository,
    private readonly reminderSettingsRepository: ReminderSettingsRepository,
    private readonly businessRepository: BusinessRepository,
    private readonly clientRepository: ClientRepository,
    private readonly userRepository: UserRepository,
    private readonly employeeRepository: EmployeeRepository,
  ) {}

  public async onBooked(
    manager: EntityManager,
    appointment_id: string,
    now = new Date(),
  ): Promise<void> {
    const context = await this.load(manager, appointment_id);
    if (!context) return;
    await this.planClientReminders(manager, context, now);
    await this.notifyStaff(manager, context, 'staff_appointment_created', now);
  }

  /** Also for changed contacts. A message to the staff about the new visit is not lost. */
  public async onRescheduled(
    manager: EntityManager,
    appointment_id: string,
    now = new Date(),
  ): Promise<void> {
    const unsent = await this.notificationRepository.findUnsentToStaff(manager, appointment_id);
    await this.notificationRepository.cancelPending(manager, appointment_id);
    const context = await this.load(manager, appointment_id);
    if (!context) return;
    await this.planClientReminders(manager, context, now);
    await this.notificationRepository.createMany(
      manager,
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

  public async onCancelled(
    manager: EntityManager,
    appointment_id: string,
    now = new Date(),
  ): Promise<void> {
    await this.notificationRepository.cancelPending(manager, appointment_id);
    const context = await this.load(manager, appointment_id);
    if (context) await this.notifyStaff(manager, context, 'staff_appointment_cancelled', now);
  }

  /**
   * Sends what is due. Each notification is locked while it is delivered, so parallel workers
   * never send the same one, and is retried up to `NOTIFICATION_MAX_ATTEMPTS` times.
   */
  public async dispatchDue(send: Sender, now = new Date()): Promise<number> {
    const attempted: string[] = [];
    while (await this.dispatchNext(send, now, attempted));
    return attempted.length;
  }

  private dispatchNext(send: Sender, now: Date, attempted: string[]): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const notification = await this.notificationRepository.lockNextDue(manager, now, attempted);
      if (!notification) return false;

      attempted.push(notification.id);
      const attempts = notification.attempts + 1;
      try {
        await send(notification, renderNotification(notification));
        await this.notificationRepository.update(manager, notification.id, {
          status: 'SENT',
          sent_at: now,
          attempts,
          error: null,
        });
      } catch (error) {
        await this.notificationRepository.update(manager, notification.id, {
          status: attempts >= NOTIFICATION_MAX_ATTEMPTS ? 'FAILED' : 'PENDING',
          attempts,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      return true;
    });
  }

  /** `null` when the business has not configured notifications. */
  private async load(
    manager: EntityManager,
    appointment_id: string,
  ): Promise<NotificationContext | null> {
    const appointment = await this.appointmentRepository.findById(manager, appointment_id);
    if (!appointment) throw notFound('Appointment');
    const { business_id } = appointment;
    const settings = await this.reminderSettingsRepository.findByBusiness(manager, business_id);
    if (!settings) return null;
    const business = await this.businessRepository.getById(manager, business_id);
    const client = await this.clientRepository.getById(manager, appointment.client_id);
    return { appointment, settings, business, client };
  }

  private async planClientReminders(
    manager: EntityManager,
    context: NotificationContext,
    now: Date,
  ): Promise<void> {
    const { client, appointment, settings } = context;
    const user = client.user_id
      ? await this.userRepository.findById(manager, client.user_id)
      : null;
    const recipient = { user, phone: client.phone, email: client.email };
    const rows = planReminders(appointment, settings, now).flatMap(({ channel, planned_at }) =>
      this.build(context, 'appointment_reminder', recipient, channel, planned_at),
    );
    await this.notificationRepository.createMany(manager, rows);
  }

  private async notifyStaff(
    manager: EntityManager,
    context: NotificationContext,
    template: NotificationTemplate,
    now: Date,
  ): Promise<void> {
    const { settings } = context;
    if (!settings.copy_to_roles.length) return;
    const staff = await this.employeeRepository.findActiveByRoles(
      manager,
      settings.business_id,
      settings.copy_to_roles,
    );
    const rows = staff.flatMap(({ user = null, phone, email }) =>
      settings.channels.flatMap((channel) =>
        this.build(context, template, { user, phone, email }, channel, now),
      ),
    );
    await this.notificationRepository.createMany(manager, rows);
  }

  /** Empty when the recipient cannot be reached through the channel. */
  private build(
    context: NotificationSubject,
    template: NotificationTemplate,
    { user, phone, email }: NotificationRecipient,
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
