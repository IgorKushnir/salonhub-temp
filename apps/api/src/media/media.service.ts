import { Injectable } from '@nestjs/common';
import { MAX_PROCEDURE_IMAGES, type MediaOwnerType, SINGLETON_MEDIA_KINDS } from '@salonhub/shared';
import { DataSource, type EntityManager, In, IsNull } from 'typeorm';
import { conflict, notFound } from '../common/errors';
import { Business, Employee, Media, Procedure, User } from '../database/entities';
import type { CreateMediaDto } from './dto/media.dto';
import { ImageStorage } from './image-storage';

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
  constructor(
    private readonly dataSource: DataSource,
    private readonly storage: ImageStorage,
  ) {}

  /**
   * Adds a gallery photo, or replaces the owner's logo, cover or avatar. An image of a procedure
   * gets the first free place, whatever `sort` is sent.
   */
  async attach(dto: CreateMediaDto): Promise<Media> {
    const { media, replaced } = await this.dataSource.transaction((manager) =>
      this.save(manager, dto),
    );
    await this.storage.remove(replaced);
    return media;
  }

  /**
   * `attach` as a part of a transaction. The files of the `replaced` keys must be removed after the
   * commit, because a rollback would bring their records back.
   */
  async save(
    manager: EntityManager,
    dto: CreateMediaDto,
  ): Promise<{ media: Media; replaced: string[] }> {
    const { owner_type, owner_id, kind } = dto;
    if (owner_type === 'PROCEDURE') {
      const sort = await this.freePlace(manager, owner_id);
      return { media: await manager.save(manager.create(Media, { ...dto, sort })), replaced: [] };
    }
    // The polymorphic owner has no foreign key, so it is checked here.
    if (!(await manager.existsBy(OWNERS[owner_type], { id: owner_id }))) throw notFound('Owner');
    let replaced: string[] = [];
    if ((SINGLETON_MEDIA_KINDS as readonly string[]).includes(kind)) {
      const previous = await manager.findBy(Media, { owner_type, owner_id, kind });
      replaced = previous.map(({ storage_key }) => storage_key);
      await manager.delete(Media, { owner_type, owner_id, kind });
    }
    const media = await manager.save(manager.create(Media, dto));
    if (owner_type === 'USER') await manager.update(User, owner_id, { avatar: media.id });
    return { media, replaced };
  }

  /**
   * Removes the records of all images of the owners, which have no foreign key to do it. Returns
   * the keys for `removeFiles` after the commit.
   */
  async detachAll(
    manager: EntityManager,
    owner_type: MediaOwnerType,
    owner_ids: string[],
  ): Promise<string[]> {
    const where = { owner_type, owner_id: In(owner_ids) };
    const images = await manager.findBy(Media, where);
    await manager.delete(Media, where);
    return images.map(({ storage_key }) => storage_key);
  }

  /** Removes files whose records are gone. Never fails: a file that stays is only logged. */
  removeFiles(keys: string[]): Promise<void> {
    return this.storage.remove(keys);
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
