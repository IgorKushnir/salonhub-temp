import { Injectable } from '@nestjs/common';
import type { AuthProvider } from '@salonhub/shared';
import type { EntityManager } from 'typeorm';
import { AuthIdentity } from '../database/entities';

@Injectable()
export class AuthIdentityRepository {
  /** With the user. */
  public findBySubject(
    manager: EntityManager,
    provider: AuthProvider,
    provider_subject: string,
  ): Promise<AuthIdentity | null> {
    return manager.findOne(AuthIdentity, {
      where: { provider, provider_subject },
      relations: { user: true },
    });
  }

  public async create(
    manager: EntityManager,
    values: Pick<AuthIdentity, 'user_id' | 'provider' | 'provider_subject' | 'email'>,
  ): Promise<void> {
    await manager.insert(AuthIdentity, values);
  }

  public async removeByUser(manager: EntityManager, user_id: string): Promise<void> {
    await manager.delete(AuthIdentity, { user_id });
  }
}
