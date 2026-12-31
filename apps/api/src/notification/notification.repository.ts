import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Appointment, Notification } from '../database/entities';

@Injectable()
export class NotificationRepository {
  /** Messages to the staff about a new visit that were not sent yet. */
  public findUnsentToStaff(
    manager: EntityManager,
    appointment_id: string,
  ): Promise<Notification[]> {
    return manager.findBy(Notification, {
      appointment_id,
      status: 'PENDING',
      template: 'staff_appointment_created',
    });
  }

  /** Skips what another worker is sending, and the given ids. */
  public lockNextDue(
    manager: EntityManager,
    now: Date,
    except_ids: string[],
  ): Promise<Notification | null> {
    const due = manager
      .createQueryBuilder(Notification, 'notification')
      .where(`notification.status = 'PENDING' AND notification.planned_at <= :now`, { now })
      .orderBy('notification.planned_at')
      .limit(1)
      .setLock('pessimistic_write')
      .setOnLocked('skip_locked');
    if (except_ids.length) due.andWhere('notification.id NOT IN (:...except_ids)', { except_ids });
    return due.getOne();
  }

  public async createMany(manager: EntityManager, rows: Partial<Notification>[]): Promise<void> {
    if (rows.length) await manager.insert(Notification, rows);
  }

  public async update(
    manager: EntityManager,
    id: string,
    values: Partial<Notification>,
  ): Promise<void> {
    await manager.update(Notification, id, values);
  }

  public async cancelPending(manager: EntityManager, appointment_id: string): Promise<void> {
    await manager.update(
      Notification,
      { appointment_id, status: 'PENDING' },
      { status: 'CANCELLED' },
    );
  }

  public async removeByRecipient(manager: EntityManager, recipient_user_id: string): Promise<void> {
    await manager.delete(Notification, { recipient_user_id });
  }

  public async removeByClient(manager: EntityManager, client_id: string): Promise<void> {
    const visits = manager
      .createQueryBuilder()
      .subQuery()
      .select('visit.id')
      .from(Appointment, 'visit')
      .where('visit.client_id = :client_id')
      .getQuery();
    await manager
      .createQueryBuilder()
      .delete()
      .from(Notification)
      .where(`appointment_id IN ${visits}`, { client_id })
      .execute();
  }
}
