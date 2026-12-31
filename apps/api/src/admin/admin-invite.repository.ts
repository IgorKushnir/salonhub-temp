import { Injectable } from '@nestjs/common';
import { type EntityManager, LessThanOrEqual, MoreThan } from 'typeorm';
import { AdminInvite, type User } from '../database/entities';

/** Emails of invites are stored in lower case. */
@Injectable()
export class AdminInviteRepository {
  /** Those that can still be accepted, newest first. */
  public findPending(manager: EntityManager, now: Date): Promise<AdminInvite[]> {
    return manager.find(AdminInvite, {
      where: { status: 'PENDING', expires_at: MoreThan(now) },
      order: { created_at: 'DESC', id: 'ASC' },
    });
  }

  public findByToken(manager: EntityManager, token_hash: string): Promise<AdminInvite | null> {
    return manager.findOneBy(AdminInvite, { token_hash });
  }

  public lockByToken(manager: EntityManager, token_hash: string): Promise<AdminInvite | null> {
    return manager.findOne(AdminInvite, {
      where: { token_hash },
      lock: { mode: 'pessimistic_write' },
    });
  }

  public create(manager: EntityManager, values: Partial<AdminInvite>): Promise<AdminInvite> {
    return manager.save(manager.create(AdminInvite, values));
  }

  public async accept(manager: EntityManager, id: string, accepted_by: string): Promise<void> {
    await manager.update(AdminInvite, id, { status: 'ACCEPTED', accepted_by });
  }

  /** `false` when it can no longer be accepted anyway. */
  public async revoke(manager: EntityManager, id: string, now: Date): Promise<boolean> {
    const { affected } = await manager.update(
      AdminInvite,
      { id, status: 'PENDING', expires_at: MoreThan(now) },
      { status: 'REVOKED' },
    );
    return Boolean(affected);
  }

  /** Makes the current link of an email invalid. */
  public async endPending(manager: EntityManager, email: string, now: Date): Promise<void> {
    const pending = { email, status: 'PENDING' as const };
    await manager.update(
      AdminInvite,
      { ...pending, expires_at: LessThanOrEqual(now) },
      { status: 'EXPIRED' },
    );
    await manager.update(AdminInvite, pending, { status: 'REVOKED' });
  }

  /** Otherwise a removed admin could come back with a link prepared earlier. */
  public async revokeByCreator(manager: EntityManager, created_by: string): Promise<void> {
    await manager.update(AdminInvite, { created_by, status: 'PENDING' }, { status: 'REVOKED' });
  }

  /** For a deleted account: its own invites end, and those that contain its email are removed. */
  public async forgetUser(
    manager: EntityManager,
    { id, email }: Pick<User, 'id' | 'email'>,
  ): Promise<void> {
    await this.revokeByCreator(manager, id);
    await manager.delete(AdminInvite, { accepted_by: id });
    if (email) await manager.delete(AdminInvite, { email: email.toLowerCase() });
  }
}
