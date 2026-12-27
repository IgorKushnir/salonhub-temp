import { Injectable } from '@nestjs/common';
import {
  type AdminInvite as AdminInviteView,
  adminInviteExpiresAt,
  type AdminInvitePreview,
  AdminInviteSchema,
  type CreatedAdminInvite,
  resolveInviteStatus,
} from '@salonhub/shared';
import { DataSource, IsNull, MoreThan, Raw } from 'typeorm';
import { createToken, hashToken } from '../common/crypto/hash';
import { conflict, forbidden, notFound } from '../common/errors';
import { AdminInvite, User } from '../database/entities';
import { endPendingAdminInvite } from './admin-invites';

const toView = (invite: AdminInvite): AdminInviteView =>
  AdminInviteSchema.parse({
    ...invite,
    expires_at: invite.expires_at.toISOString(),
    created_at: invite.created_at.toISOString(),
  });

function assertValid(invite: AdminInvite | null, now: Date): asserts invite {
  if (!invite) throw notFound('Invite');
  if (resolveInviteStatus(invite, now) !== 'PENDING') {
    throw conflict('INVITE_NOT_VALID', 'The invite is not valid any more');
  }
}

/** The only way to become an admin. Users are always locked before invites. */
@Injectable()
export class AdminInviteService {
  constructor(private readonly dataSource: DataSource) {}

  /** Invites that can still be accepted, newest first. */
  async list(now = new Date()): Promise<AdminInviteView[]> {
    const invites = await this.dataSource.manager.find(AdminInvite, {
      where: { status: 'PENDING', expires_at: MoreThan(now) },
      order: { created_at: 'DESC', id: 'ASC' },
    });
    return invites.map(toView);
  }

  /**
   * The previous link of the email stops working. Only this answer contains the token.
   * `created_by` is `null` for the server command.
   */
  create(email: string, created_by: string | null, now = new Date()): Promise<CreatedAdminInvite> {
    return this.dataSource.transaction(async (manager) => {
      if (created_by) {
        // An admin who is being removed now must not leave a new invite behind.
        const inviter = await manager.findOne(User, {
          where: { id: created_by, is_admin: true },
          lock: { mode: 'pessimistic_read' },
        });
        if (!inviter) throw forbidden('Only admins can do this');
      }
      const sameEmail = Raw((column) => `lower(${column}) = :email`, { email });
      if (await manager.existsBy(User, { email: sameEmail, is_admin: true })) {
        throw conflict('ALREADY_ADMIN', 'This person is already an admin');
      }
      await endPendingAdminInvite(manager, email, now);
      const token = createToken();
      const invite = await manager.save(
        manager.create(AdminInvite, {
          email,
          token_hash: hashToken(token),
          expires_at: adminInviteExpiresAt(now),
          created_by,
        }),
      );
      return { ...toView(invite), token };
    });
  }

  async revoke(id: string, now = new Date()): Promise<void> {
    const { affected } = await this.dataSource.manager.update(
      AdminInvite,
      { id, status: 'PENDING', expires_at: MoreThan(now) },
      { status: 'REVOKED' },
    );
    if (!affected) throw notFound('Invite');
  }

  /** The invited email is not told: anyone with the link could otherwise register it. */
  async preview(token: string, now = new Date()): Promise<AdminInvitePreview> {
    const token_hash = hashToken(token);
    const invite = await this.dataSource.manager.findOneBy(AdminInvite, { token_hash });
    assertValid(invite, now);
    return { expires_at: invite.expires_at.toISOString() };
  }

  /**
   * Only for an account with the invited email. This does not prove that the person owns it,
   * because typed emails are not verified yet, but a forwarded link does not work for just anyone.
   * A refusal leaves the invite pending.
   */
  accept(user_id: string, token: string, now = new Date()): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { id: user_id, deleted_at: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw notFound('User');
      const invite = await manager.findOne(AdminInvite, {
        where: { token_hash: hashToken(token) },
        lock: { mode: 'pessimistic_write' },
      });
      assertValid(invite, now);
      if (user.email?.toLowerCase() !== invite.email.toLowerCase()) {
        throw conflict('INVITE_OTHER_EMAIL', 'The invite is for another email');
      }
      await manager.update(User, user_id, { is_admin: true });
      await manager.update(AdminInvite, invite.id, { status: 'ACCEPTED', accepted_by: user_id });
    });
  }
}
