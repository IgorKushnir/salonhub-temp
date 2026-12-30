import { Injectable } from '@nestjs/common';
import type { MediaOwnerType } from '@salonhub/shared';
import { type EntityManager, type FindOptionsWhere, In } from 'typeorm';
import { Media } from '../database/entities';
import type { MediaOwner } from './types/media.types';

const IN_ORDER = { sort: 'ASC', id: 'ASC' } as const;

@Injectable()
export class MediaRepository {
  public findAvatar(manager: EntityManager, user_id: string, id: string): Promise<Media | null> {
    return manager.findOneBy(Media, {
      id,
      owner_type: 'USER',
      owner_id: user_id,
      kind: 'AVATAR',
    });
  }

  public findByOwner(
    manager: EntityManager,
    { owner_type, owner_id }: MediaOwner,
  ): Promise<Media[]> {
    return manager.find(Media, {
      where: { owner_type, owner_id },
      order: IN_ORDER,
    });
  }

  /** The images of a public business, with those of its procedures and employees. */
  public findForBusinessPage(
    manager: EntityManager,
    business_id: string,
    { procedure_ids, employee_ids }: { procedure_ids: string[]; employee_ids: string[] },
  ): Promise<Media[]> {
    return this.findWhere(manager, [
      { owner_type: 'BUSINESS', owner_id: business_id },
      { owner_type: 'PROCEDURE', owner_id: In(procedure_ids) },
      { owner_type: 'EMPLOYEE', owner_id: In(employee_ids) },
    ]);
  }

  /** The logo of the business and the avatars of the employees. */
  public findForBookingPage(
    manager: EntityManager,
    business_id: string,
    employee_ids: string[],
  ): Promise<Media[]> {
    return this.findWhere(manager, [
      { owner_type: 'BUSINESS', owner_id: business_id, kind: 'LOGO' },
      { owner_type: 'EMPLOYEE', owner_id: In(employee_ids) },
    ]);
  }

  public create(manager: EntityManager, values: Partial<Media>): Promise<Media> {
    return manager.save(manager.create(Media, values));
  }

  public async removeByOwners(
    manager: EntityManager,
    owner_type: MediaOwnerType,
    owner_ids: string[],
    kind?: Media['kind'],
  ): Promise<void> {
    await manager.delete(Media, { owner_type, owner_id: In(owner_ids), ...(kind && { kind }) });
  }

  private findWhere(manager: EntityManager, where: FindOptionsWhere<Media>[]): Promise<Media[]> {
    return manager.find(Media, { where, order: IN_ORDER });
  }
}
