import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { ModerationEvent } from '../database/entities';

const NEWEST = { created_at: 'DESC', id: 'ASC' } as const;

/** The log can only grow: the database refuses updates and deletes. */
@Injectable()
export class ModerationEventRepository {
  public findLatest(manager: EntityManager, business_id: string): Promise<ModerationEvent | null> {
    return manager.findOne(ModerationEvent, { where: { business_id }, order: NEWEST });
  }

  /** Newest first, with the names of the admins. */
  public findOfBusiness(manager: EntityManager, business_id: string): Promise<ModerationEvent[]> {
    return manager.find(ModerationEvent, {
      where: { business_id },
      relations: { admin: true },
      select: {
        id: true,
        action: true,
        reason: true,
        created_at: true,
        admin: { id: true, first_name: true, last_name: true },
      },
      order: NEWEST,
    });
  }

  public existsFor(
    manager: EntityManager,
    owner: { business_id: string } | { admin_id: string },
  ): Promise<boolean> {
    return manager.existsBy(ModerationEvent, owner);
  }

  public create(
    manager: EntityManager,
    values: Partial<ModerationEvent>,
  ): Promise<ModerationEvent> {
    return manager.save(manager.create(ModerationEvent, values));
  }
}
