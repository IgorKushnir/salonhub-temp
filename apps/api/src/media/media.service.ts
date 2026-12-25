import { Injectable } from '@nestjs/common';
import { type MediaOwnerType, SINGLETON_MEDIA_KINDS } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { notFound } from '../common/errors';
import { Business, Employee, Media, User } from '../database/entities';
import type { CreateMediaDto } from './dto/media.dto';

const OWNERS: Record<MediaOwnerType, typeof Business | typeof Employee | typeof User> = {
  BUSINESS: Business,
  EMPLOYEE: Employee,
  USER: User,
};

@Injectable()
export class MediaService {
  constructor(private readonly dataSource: DataSource) {}

  /** Adds a gallery photo, or replaces the owner's logo, cover or avatar. */
  attach(dto: CreateMediaDto): Promise<Media> {
    const { owner_type, owner_id, kind } = dto;
    return this.dataSource.transaction(async (manager) => {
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
}
