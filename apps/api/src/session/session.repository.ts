import { Injectable } from '@nestjs/common';
import { type EntityManager, IsNull, MoreThan } from 'typeorm';
import { Session } from '../database/entities';

@Injectable()
export class SessionRepository {
  /** Not revoked, not expired, and of an account that still exists. */
  public isLive(
    manager: EntityManager,
    { id, user_id }: Pick<Session, 'id' | 'user_id'>,
    now: Date,
  ): Promise<boolean> {
    return manager.existsBy(Session, {
      id,
      user_id,
      revoked_at: IsNull(),
      expires_at: MoreThan(now),
      user: { deleted_at: IsNull() },
    });
  }

  public lockById(manager: EntityManager, id: string): Promise<Session | null> {
    return manager.findOne(Session, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  public create(manager: EntityManager, values: Partial<Session>): Promise<Session> {
    return manager.save(manager.create(Session, values));
  }

  public async rotate(
    manager: EntityManager,
    id: string,
    refresh_token_hash: string,
  ): Promise<void> {
    await manager.update(Session, id, { refresh_token_hash });
  }

  /** The time of the first revocation stays. */
  public async revoke(manager: EntityManager, id: string, now: Date): Promise<void> {
    await manager.update(Session, { id, revoked_at: IsNull() }, { revoked_at: now });
  }

  public async removeByUser(manager: EntityManager, user_id: string): Promise<void> {
    await manager.delete(Session, { user_id });
  }
}
