import { Injectable } from '@nestjs/common';
import type { AuthResult, User as UserView } from '@salonhub/shared';
import { DataSource, type EntityManager, In, IsNull, Not } from 'typeorm';
import { forgetAdminInvites } from '../admin/admin-invites';
import { hashSecret } from '../common/crypto/hash';
import { conflict, notFound, unprocessable } from '../common/errors';
import {
  Appointment,
  AuthIdentity,
  Business,
  Client,
  Employee,
  Favorite,
  Media,
  ModerationEvent,
  Notification,
  OtpCode,
  Review,
  Session,
  User,
} from '../database/entities';
import { violatedUnique } from '../database/unique-violation';
import { MediaService } from '../media/media.service';
import { SessionService } from '../session/session.service';
import type { RegisterUserDto, UpdateUserDto } from './dto/user.dto';
import { toUserView } from './user-view';

export const DELETED_USER_NAME = 'Deleted user';

/** Every method except `register` works on the signed-in user's own account. */
@Injectable()
export class UserService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly sessions: SessionService,
    private readonly media: MediaService,
  ) {}

  /** Creates the account and signs the person in. */
  async register({ password, ...fields }: RegisterUserDto, device?: string): Promise<AuthResult> {
    const password_hash = await hashSecret(password);
    try {
      return await this.dataSource.transaction(async (manager) => {
        const { id } = await manager.save(manager.create(User, { ...fields, password_hash }));
        const user = await manager.findOneByOrFail(User, { id });
        return { user: toUserView(user), tokens: await this.sessions.start(manager, id, device) };
      });
    } catch (error) {
      const constraint = violatedUnique(error);
      if (constraint === 'uq_users_email') throw conflict('EMAIL_TAKEN', 'The email is taken');
      if (constraint === 'uq_users_phone') throw conflict('PHONE_TAKEN', 'The phone is taken');
      throw error;
    }
  }

  async get(id: string): Promise<UserView> {
    const user = await this.dataSource.manager.findOneBy(User, { id });
    if (!user) throw notFound('User');
    return toUserView(user);
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserView> {
    const { manager } = this.dataSource;
    if (dto.avatar) {
      const own = { id: dto.avatar, owner_type: 'USER', owner_id: id, kind: 'AVATAR' } as const;
      if (!(await manager.existsBy(Media, own))) {
        throw unprocessable('AVATAR_NOT_FOUND', 'The avatar is not an image of this user');
      }
    }
    if (Object.keys(dto).length) await manager.update(User, id, dto);
    return this.get(id);
  }

  /** Removes the account, or anonymizes it when the history of a business refers to it. */
  async remove(id: string): Promise<'deleted' | 'anonymized'> {
    let files: string[] = [];
    const result = await this.dataSource.transaction(async (manager) => {
      // The lock also blocks new rows that would refer to the user.
      const user = await manager.findOne(User, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user) throw notFound('User');
      if (await manager.existsBy(Business, { owner_id: id, deleted_at: IsNull() })) {
        throw conflict('USER_OWNS_BUSINESS', 'Delete the businesses before the account');
      }
      // Neither has a foreign key to the user.
      files = await this.media.detachAll(manager, 'USER', [id]);
      const contacts = [user.email, user.phone].filter((contact) => contact !== null);
      await manager.delete(OtpCode, { destination: In(contacts) });

      await forgetAdminInvites(manager, user);

      if (await this.hasHistory(manager, id)) {
        await this.anonymize(manager, id);
        return 'anonymized' as const;
      }
      await manager.delete(User, id);
      return 'deleted' as const;
    });
    await this.media.removeFiles(files);
    return result;
  }

  private async hasHistory(manager: EntityManager, id: string): Promise<boolean> {
    return (
      (await manager.existsBy(Appointment, { created_by: id })) ||
      (await manager.existsBy(Review, { user_id: id })) ||
      (await manager.existsBy(ModerationEvent, { admin_id: id })) ||
      (await manager.existsBy(Business, { owner_id: id, deleted_at: Not(IsNull()) }))
    );
  }

  private async anonymize(manager: EntityManager, id: string): Promise<void> {
    await manager.delete(AuthIdentity, { user_id: id });
    await manager.delete(Session, { user_id: id });
    await manager.delete(Favorite, { user_id: id });
    await manager.delete(Notification, { recipient_user_id: id });
    // These records belong to the business; only the link to the account goes.
    await manager.update(Client, { user_id: id }, { user_id: null });
    await manager.update(Employee, { user_id: id }, { user_id: null });
    await manager.update(User, id, {
      email: null,
      phone: null,
      first_name: DELETED_USER_NAME,
      last_name: null,
      birthday: null,
      news_subscribed: false,
      avatar: null,
      is_admin: false,
      password_hash: null,
      email_verified_at: null,
      deleted_at: new Date(),
    });
  }
}
