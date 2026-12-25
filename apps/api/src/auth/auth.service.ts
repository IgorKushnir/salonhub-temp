import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { AuthProvider, AuthResult } from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { createToken, hashSecret, verifySecret } from '../common/crypto/hash';
import { conflict, unauthorized, unprocessable } from '../common/errors';
import { AuthIdentity, User } from '../database/entities';
import { violatedUnique } from '../database/unique-violation';
import { SessionService } from '../session/session.service';
import { toUserView } from '../user/user-view';
import type { LoginDto, ProviderLoginDto } from './dto/auth.dto';
import { type ProviderIdentity, ProviderTokenVerifier } from './provider-token.verifier';

const MAX_NAME_LENGTH = 80;

const invalidCredentials = () =>
  unauthorized('INVALID_CREDENTIALS', 'The email or the password is wrong');

@Injectable()
export class AuthService implements OnModuleInit {
  /** Checked when there is no account, so that the answer takes equally long. */
  private dummyHash!: string;

  constructor(
    private readonly dataSource: DataSource,
    private readonly sessions: SessionService,
    private readonly verifier: ProviderTokenVerifier,
  ) {}

  async onModuleInit(): Promise<void> {
    this.dummyHash = await hashSecret(createToken());
  }

  async login({ email, password }: LoginDto, device?: string): Promise<AuthResult> {
    const user = await this.byEmail(this.dataSource.manager, email).getOne();
    if (!(await this.passwordMatches(user, password))) throw invalidCredentials();
    return this.signIn(this.dataSource.manager, user!, device);
  }

  async loginWithProvider(dto: ProviderLoginDto, device?: string): Promise<AuthResult> {
    const identity = await this.verifier.verify(dto.provider, dto.id_token);
    const attempt = () =>
      this.dataSource.transaction(async (manager) => {
        const user = await this.resolveUser(manager, dto, identity);
        return this.signIn(manager, user, device);
      });
    try {
      return await attempt();
    } catch (error) {
      // A parallel request created the account or the identity first: now it can be found.
      if (violatedUnique(error) === null) throw error;
      return attempt();
    }
  }

  private async resolveUser(
    manager: EntityManager,
    dto: ProviderLoginDto,
    identity: ProviderIdentity,
  ): Promise<User> {
    const { provider } = dto;
    const { subject: provider_subject, email } = identity;
    const known = await manager.findOne(AuthIdentity, {
      where: { provider, provider_subject },
      relations: { user: true },
    });
    if (known?.user) return known.user;
    if (!email) {
      throw unprocessable('PROVIDER_EMAIL_REQUIRED', 'The provider gave no verified email');
    }

    const existing = await this.byEmail(manager, email).setLock('pessimistic_write').getOne();
    if (existing) return this.connect(manager, existing, dto, provider_subject, email);

    const cut = (name?: string | null) => name?.slice(0, MAX_NAME_LENGTH).trim() || null;
    const created = await manager.save(
      manager.create(User, {
        email,
        first_name: cut(identity.first_name ?? dto.first_name) ?? cut(email.split('@')[0])!,
        last_name: cut(identity.last_name ?? dto.last_name),
        locale: dto.locale,
        email_verified_at: new Date(),
      }),
    );
    await this.link(manager, created.id, provider, provider_subject, email);
    return manager.findOneByOrFail(User, { id: created.id });
  }

  /**
   * An email typed at registration proves nothing: somebody could have registered it in advance to
   * get into the account its real owner opens later. Such an account asks for its password first.
   */
  private async connect(
    manager: EntityManager,
    user: User,
    { provider, password }: ProviderLoginDto,
    provider_subject: string,
    email: string,
  ): Promise<User> {
    if (!user.email_verified_at) {
      if (!password) {
        throw conflict('ACCOUNT_LINK_REQUIRED', 'Enter the password of the existing account');
      }
      if (!(await this.passwordMatches(user, password))) throw invalidCredentials();
      await manager.update(User, user.id, { email_verified_at: new Date() });
    }
    await this.link(manager, user.id, provider, provider_subject, email);
    return manager.findOneByOrFail(User, { id: user.id });
  }

  private async link(
    manager: EntityManager,
    user_id: string,
    provider: AuthProvider,
    provider_subject: string,
    email: string,
  ): Promise<void> {
    await manager.insert(AuthIdentity, { user_id, provider, provider_subject, email });
  }

  private byEmail(manager: EntityManager, email: string) {
    return manager
      .createQueryBuilder(User, 'user')
      .where('lower(user.email) = lower(:email)', { email });
  }

  private async passwordMatches(user: User | null, password: string): Promise<boolean> {
    const matches = await verifySecret(user?.password_hash ?? this.dummyHash, password);
    return matches && Boolean(user?.password_hash);
  }

  private async signIn(manager: EntityManager, user: User, device?: string): Promise<AuthResult> {
    return { user: toUserView(user), tokens: await this.sessions.start(manager, user.id, device) };
  }
}
