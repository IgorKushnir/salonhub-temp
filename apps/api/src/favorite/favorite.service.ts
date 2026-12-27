import { Injectable } from '@nestjs/common';
import type { FavoriteQuery, Paginated } from '@salonhub/shared';
import { DataSource, IsNull } from 'typeorm';
import { conflict, notFound } from '../common/errors';
import { Business, Favorite } from '../database/entities';

/** Every method takes the signed-in user's id: favorites are private to their owner. */
@Injectable()
export class FavoriteService {
  constructor(private readonly dataSource: DataSource) {}

  has(user_id: string, business_id: string): Promise<boolean> {
    return this.dataSource.manager.existsBy(Favorite, { user_id, business_id });
  }

  /** Saving twice has no extra effect. */
  async add(user_id: string, business_id: string): Promise<void> {
    const business = await this.dataSource.manager.findOneBy(Business, {
      id: business_id,
      deleted_at: IsNull(),
    });
    if (!business) throw notFound('Business');
    if (business.status !== 'PUBLISHED') {
      throw conflict('BUSINESS_NOT_PUBLISHED', 'Only a published business can be saved');
    }
    await this.dataSource
      .createQueryBuilder()
      .insert()
      .into(Favorite)
      .values({ user_id, business_id })
      .orIgnore()
      .execute();
  }

  /** Removing a missing favorite succeeds. */
  async remove(user_id: string, business_id: string): Promise<void> {
    await this.dataSource.manager.delete(Favorite, { user_id, business_id });
  }

  /** Newest first. Unpublished businesses are hidden, not removed. */
  async list(user_id: string, { page, page_size }: FavoriteQuery): Promise<Paginated<Favorite>> {
    const [items, total] = await this.dataSource.manager.findAndCount(Favorite, {
      where: { user_id, business: { status: 'PUBLISHED' } },
      relations: { business: true },
      order: { created_at: 'DESC' },
      take: page_size,
      skip: (page - 1) * page_size,
    });
    return { items, total, page, page_size };
  }
}
