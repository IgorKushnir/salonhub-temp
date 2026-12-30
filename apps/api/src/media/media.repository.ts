import { Injectable } from '@nestjs/common';
import type { MediaOwnerType } from '@salonhub/shared';
import { type EntityManager, type FindOptionsWhere, In } from 'typeorm';
import { Media } from '../database/entities';
import type { MediaOwner } from './types/media.types';

const IN_ORDER = { sort: 'ASC', id: 'ASC' } as const;

@Injectable()
export class MediaRepository {
  findById(manager: EntityManager, id: string): Promise<Media | null> {
    return manager.findOneBy(Media, { id });
  }

  findAvatar(manager: EntityManager, user_id: string, id: string): Promise<Media | null> {
    return manager.findOneBy(Media, {
      id,
      owner_type: 'USER',
      owner_id: user_id,
      kind: 'AVATAR',
    });
  }

  findByOwner(
    manager: EntityManager,
    { owner_type, owner_id }: MediaOwner,
    kind?: Media['kind'],
  ): Promise<Media[]> {
    return manager.find(Media, {
      where: { owner_type, owner_id, ...(kind && { kind }) },
      order: IN_ORDER,
    });
  }

  /** The images of a public business, with those of its procedures and employees. */
  findForBusinessPage(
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
  findForBookingPage(
    manager: EntityManager,
    business_id: string,
    employee_ids: string[],
  ): Promise<Media[]> {
    return this.findWhere(manager, [
      { owner_type: 'BUSINESS', owner_id: business_id, kind: 'LOGO' },
      { owner_type: 'EMPLOYEE', owner_id: In(employee_ids) },
    ]);
  }

  create(manager: EntityManager, values: Partial<Media>): Promise<Media> {
    return manager.save(manager.create(Media, values));
  }

  async remove(manager: EntityManager, id: string): Promise<void> {
    await manager.delete(Media, id);
  }

  /** Returns the keys of the files, which must be removed after the commit. */
  async removeByOwners(
    manager: EntityManager,
    owner_type: MediaOwnerType,
    owner_ids: string[],
    kind?: Media['kind'],
  ): Promise<string[]> {
    const where = { owner_type, owner_id: In(owner_ids), ...(kind && { kind }) };
    const images = await manager.findBy(Media, where);
    await manager.delete(Media, where);
    return images.map(({ storage_key }) => storage_key);
  }

  private findWhere(manager: EntityManager, where: FindOptionsWhere<Media>[]): Promise<Media[]> {
    return manager.find(Media, { where, order: IN_ORDER });
  }
}
