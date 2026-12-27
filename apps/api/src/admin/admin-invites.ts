import { type EntityManager, LessThanOrEqual } from 'typeorm';
import { AdminInvite, type User } from '../database/entities';

/** Makes the current link of an email invalid. Emails of invites are stored in lower case. */
export async function endPendingAdminInvite(
  manager: EntityManager,
  email: string,
  now: Date,
): Promise<void> {
  const pending = { email, status: 'PENDING' as const };
  await manager.update(
    AdminInvite,
    { ...pending, expires_at: LessThanOrEqual(now) },
    { status: 'EXPIRED' },
  );
  await manager.update(AdminInvite, pending, { status: 'REVOKED' });
}

/** Otherwise a removed admin could come back with a link prepared earlier. */
export async function revokeInvitesOf(manager: EntityManager, created_by: string): Promise<void> {
  await manager.update(AdminInvite, { created_by, status: 'PENDING' }, { status: 'REVOKED' });
}

/** For a deleted account: its own invites end, and those that contain its email are removed. */
export async function forgetAdminInvites(
  manager: EntityManager,
  { id, email }: Pick<User, 'id' | 'email'>,
): Promise<void> {
  await revokeInvitesOf(manager, id);
  await manager.delete(AdminInvite, { accepted_by: id });
  if (email) await manager.delete(AdminInvite, { email: email.toLowerCase() });
}
