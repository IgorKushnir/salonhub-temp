import { Injectable } from '@nestjs/common';
import type { FavoriteQuery, Paginated } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { BusinessRepository } from '../business/business.repository';
import { conflict, notFound } from '../common/errors';
import { Favorite } from '../database/entities';
import { FavoriteRepository } from './favorite.repository';

/** Every method takes the signed-in user's id: favorites are private to their owner. */
@Injectable()
export class FavoriteService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly favoriteRepository: FavoriteRepository,
    private readonly businessRepository: BusinessRepository,
  ) {}

  public has(user_id: string, business_id: string): Promise<boolean> {
    return this.favoriteRepository.exists(this.dataSource.manager, user_id, business_id);
  }

  /** Saving twice has no extra effect. */
  public async add(user_id: string, business_id: string): Promise<void> {
    const { manager } = this.dataSource;
    const business = await this.businessRepository.findById(manager, business_id);
    if (!business) throw notFound('Business');
    if (business.status !== 'PUBLISHED') {
      throw conflict('BUSINESS_NOT_PUBLISHED', 'Only a published business can be saved');
    }
    await this.favoriteRepository.add(manager, user_id, business_id);
  }

  /** Removing a missing favorite succeeds. */
  public async remove(user_id: string, business_id: string): Promise<void> {
    await this.favoriteRepository.remove(this.dataSource.manager, user_id, business_id);
  }

  /** Newest first. Unpublished businesses are hidden, not removed. */
  public async list(
    user_id: string,
    { page, page_size }: FavoriteQuery,
  ): Promise<Paginated<Favorite>> {
    const [items, total] = await this.favoriteRepository.findPage(
      this.dataSource.manager,
      user_id,
      {
        page,
        page_size,
      },
    );
    return { items, total, page, page_size };
  }
}
