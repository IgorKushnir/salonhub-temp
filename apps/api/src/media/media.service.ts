import { Injectable } from '@nestjs/common';
import { MAX_PROCEDURE_IMAGES, type MediaOwnerType, SINGLETON_MEDIA_KINDS } from '@salonhub/shared';
import { DataSource, type EntityManager, IsNull } from 'typeorm';
import { conflict, notFound } from '../common/errors';
import { Business, Employee, Media, Procedure, User } from '../database/entities';
import type { CreateMediaDto } from './dto/media.dto';

const OWNERS: Record<
  Exclude<MediaOwnerType, 'PROCEDURE'>,
  typeof Business | typeof Employee | typeof User
> = {
  BUSINESS: Business,
  EMPLOYEE: Employee,
  USER: User,
};

@Injectable()
export class MediaService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * Adds a gallery photo, or replaces the owner's logo, cover or avatar. An image of a procedure
   * gets the first free place, whatever `sort` is sent.
   */
  attach(dto: CreateMediaDto): Promise<Media> {
    const { owner_type, owner_id, kind } = dto;
    return this.dataSource.transaction(async (manager) => {
      if (owner_type === 'PROCEDURE') {
        const sort = await this.freePlace(manager, owner_id);
        return manager.save(manager.create(Media, { ...dto, sort }));
      }
      // The polymorphic owner has no foreign key, so it is checked here.
      if (!(await manager.existsBy(OWNERS[owner_type], { id: owner_id }))) throw notFound('Owner');
      if ((SINGLETON_MEDIA_KINDS as readonly string[]).includes(kind)) {
        await manager.delete(Media, { owner_type, owner_id, kind });
      }
      const media = await manager.save(manager.create(Media, dto));
      if (owner_type === 'USER') await manager.update(User, owner_id, { avatar: media.id });
      return media;
    });
  }

  /** The lock keeps two images from taking one place, or a procedure that is being removed. */
  private async freePlace(manager: EntityManager, procedure_id: string): Promise<number> {
    const procedure = await manager.findOne(Procedure, {
      where: { id: procedure_id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
    if (!procedure) throw notFound('Owner');
    const images = await manager.findBy(Media, { owner_type: 'PROCEDURE', owner_id: procedure_id });
    const taken = new Set(images.map((image) => image.sort));
    for (let sort = 0; sort < MAX_PROCEDURE_IMAGES; sort++) if (!taken.has(sort)) return sort;
    throw conflict('TOO_MANY_IMAGES', `A procedure has at most ${MAX_PROCEDURE_IMAGES} images`);
  }
}
