import { Injectable } from '@nestjs/common';
import type { AuthResult, User as UserView } from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { AdminInviteRepository } from '../admin/admin-invite.repository';
import { AppointmentRepository } from '../appointment/appointment.repository';
import { AuthIdentityRepository } from '../auth/auth-identity.repository';
import { BusinessRepository } from '../business/business.repository';
import { ModerationEventRepository } from '../business/moderation-event.repository';
import { ClientRepository } from '../client/client.repository';
import { hashSecret } from '../common/crypto/hash';
import { conflict, notFound, unprocessable } from '../common/errors';
import { violatedUnique } from '../database/unique-violation';
import { EmployeeRepository } from '../employee/employee.repository';
import { FavoriteRepository } from '../favorite/favorite.repository';
import { MediaRepository } from '../media/media.repository';
import { MediaService } from '../media/media.service';
import { NotificationRepository } from '../notification/notification.repository';
import { OtpRepository } from '../otp/otp.repository';
import { ReviewRepository } from '../review/review.repository';
import { SessionRepository } from '../session/session.repository';
import { SessionService } from '../session/session.service';
import type { RegisterUserDto, UpdateUserDto } from './dto/user.dto';
import { toUserView } from './user-view';
import { UserRepository } from './user.repository';

export const DELETED_USER_NAME = 'Deleted user';

/** Every method except `register` works on the signed-in user's own account. */
@Injectable()
export class UserService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly sessions: SessionService,
    private readonly media: MediaService,
    private readonly userRepository: UserRepository,
    private readonly adminInviteRepository: AdminInviteRepository,
    private readonly appointmentRepository: AppointmentRepository,
    private readonly authIdentityRepository: AuthIdentityRepository,
    private readonly businessRepository: BusinessRepository,
    private readonly clientRepository: ClientRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly favoriteRepository: FavoriteRepository,
    private readonly mediaRepository: MediaRepository,
    private readonly moderationEventRepository: ModerationEventRepository,
    private readonly notificationRepository: NotificationRepository,
    private readonly otpRepository: OtpRepository,
    private readonly reviewRepository: ReviewRepository,
    private readonly sessionRepository: SessionRepository,
  ) {}

  /** Creates the account and signs the person in. */
  async register({ password, ...fields }: RegisterUserDto, device?: string): Promise<AuthResult> {
    const password_hash = await hashSecret(password);
    try {
      return await this.dataSource.transaction(async (manager) => {
        const { id } = await this.userRepository.create(manager, { ...fields, password_hash });
        const user = await this.userRepository.getById(manager, id);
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
    const user = await this.userRepository.findById(this.dataSource.manager, id);
    if (!user) throw notFound('User');
    return toUserView(user);
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserView> {
    const { manager } = this.dataSource;
    if (dto.avatar && !(await this.mediaRepository.findAvatar(manager, id, dto.avatar))) {
      throw unprocessable('AVATAR_NOT_FOUND', 'The avatar is not an image of this user');
    }
    if (Object.keys(dto).length) await this.userRepository.update(manager, id, dto);
    return this.get(id);
  }

  /** Removes the account, or anonymizes it when the history of a business refers to it. */
  async remove(id: string): Promise<'deleted' | 'anonymized'> {
    let files: string[] = [];
    const result = await this.dataSource.transaction(async (manager) => {
      // The lock also blocks new rows that would refer to the user.
      const user = await this.userRepository.lockById(manager, id);
      if (!user) throw notFound('User');
      if (await this.businessRepository.existsOwned(manager, id)) {
        throw conflict('USER_OWNS_BUSINESS', 'Delete the businesses before the account');
      }
      // Neither has a foreign key to the user.
      files = await this.media.detachAll(manager, 'USER', [id]);
      const contacts = [user.email, user.phone].filter((contact) => contact !== null);
      await this.otpRepository.removeByDestinations(manager, contacts);

      await this.adminInviteRepository.forgetUser(manager, user);

      if (await this.hasHistory(manager, id)) {
        await this.anonymize(manager, id);
        return 'anonymized' as const;
      }
      await this.userRepository.remove(manager, id);
      return 'deleted' as const;
    });
    await this.media.removeFiles(files);
    return result;
  }

  private async hasHistory(manager: EntityManager, id: string): Promise<boolean> {
    return (
      (await this.appointmentRepository.existsFor(manager, { created_by: id })) ||
      (await this.reviewRepository.existsFor(manager, { user_id: id })) ||
      (await this.moderationEventRepository.existsFor(manager, { admin_id: id })) ||
      (await this.businessRepository.existsDeletedOwned(manager, id))
    );
  }

  private async anonymize(manager: EntityManager, id: string): Promise<void> {
    await this.authIdentityRepository.removeByUser(manager, id);
    await this.sessionRepository.removeByUser(manager, id);
    await this.favoriteRepository.removeByUser(manager, id);
    await this.notificationRepository.removeByRecipient(manager, id);
    // These records belong to the business; only the link to the account goes.
    await this.clientRepository.unlinkUser(manager, id);
    await this.employeeRepository.unlinkUser(manager, id);
    await this.userRepository.update(manager, id, {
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
