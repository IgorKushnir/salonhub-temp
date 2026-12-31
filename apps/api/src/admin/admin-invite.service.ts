import { Injectable } from '@nestjs/common';
import {
  type AdminInvite as AdminInviteView,
  adminInviteExpiresAt,
  type AdminInvitePreview,
  AdminInviteSchema,
  type CreatedAdminInvite,
  resolveInviteStatus,
} from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { createToken, hashToken } from '../common/crypto/hash';
import { conflict, forbidden, notFound } from '../common/errors';
import { AdminInvite } from '../database/entities';
import { UserRepository } from '../user/user.repository';
import { AdminInviteRepository } from './admin-invite.repository';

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
  constructor(
    private readonly dataSource: DataSource,
    private readonly adminInviteRepository: AdminInviteRepository,
    private readonly userRepository: UserRepository,
  ) {}

  /** Invites that can still be accepted, newest first. */
  public async list(now = new Date()): Promise<AdminInviteView[]> {
    const invites = await this.adminInviteRepository.findPending(this.dataSource.manager, now);
    return invites.map(toView);
  }

  /**
   * The previous link of the email stops working. Only this answer contains the token.
   * `created_by` is `null` for the server command.
   */
  public create(
    email: string,
    created_by: string | null,
    now = new Date(),
  ): Promise<CreatedAdminInvite> {
    return this.dataSource.transaction(async (manager) => {
      if (created_by) {
        // An admin who is being removed now must not leave a new invite behind.
        const inviter = await this.userRepository.lockAdmin(manager, created_by);
        if (!inviter) throw forbidden('Only admins can do this');
      }
      if (await this.userRepository.existsAdminByEmail(manager, email)) {
        throw conflict('ALREADY_ADMIN', 'This person is already an admin');
      }
      await this.adminInviteRepository.endPending(manager, email, now);
      const token = createToken();
      const invite = await this.adminInviteRepository.create(manager, {
        email,
        token_hash: hashToken(token),
        expires_at: adminInviteExpiresAt(now),
        created_by,
      });
      return { ...toView(invite), token };
    });
  }

  public async revoke(id: string, now = new Date()): Promise<void> {
    const revoked = await this.adminInviteRepository.revoke(this.dataSource.manager, id, now);
    if (!revoked) throw notFound('Invite');
  }

  /** The invited email is not told: anyone with the link could otherwise register it. */
  public async preview(token: string, now = new Date()): Promise<AdminInvitePreview> {
    const invite = await this.adminInviteRepository.findByToken(
      this.dataSource.manager,
      hashToken(token),
    );
    assertValid(invite, now);
    return { expires_at: invite.expires_at.toISOString() };
  }

  /**
   * Only for an account with the invited email. This does not prove that the person owns it,
   * because typed emails are not verified yet, but a forwarded link does not work for just anyone.
   * A refusal leaves the invite pending.
   */
  public accept(user_id: string, token: string, now = new Date()): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const user = await this.userRepository.lockActive(manager, user_id);
      if (!user) throw notFound('User');
      const invite = await this.adminInviteRepository.lockByToken(manager, hashToken(token));
      assertValid(invite, now);
      if (user.email?.toLowerCase() !== invite.email.toLowerCase()) {
        throw conflict('INVITE_OTHER_EMAIL', 'The invite is for another email');
      }
      await this.userRepository.update(manager, user_id, { is_admin: true });
      await this.adminInviteRepository.accept(manager, invite.id, user_id);
    });
  }
}
