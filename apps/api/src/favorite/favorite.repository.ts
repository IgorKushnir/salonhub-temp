import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { PageParams } from '../common/types/query.types';
import { Favorite } from '../database/entities';

@Injectable()
export class FavoriteRepository {
  public exists(manager: EntityManager, user_id: string, business_id: string): Promise<boolean> {
    return manager.existsBy(Favorite, { user_id, business_id });
  }

  /** Only of published businesses, newest first. */
  public findPage(
    manager: EntityManager,
    user_id: string,
    { page, page_size }: PageParams,
  ): Promise<[Favorite[], number]> {
    return manager.findAndCount(Favorite, {
      where: { user_id, business: { status: 'PUBLISHED' } },
      relations: { business: true },
      order: { created_at: 'DESC' },
      take: page_size,
      skip: (page - 1) * page_size,
    });
  }

  /** Adding twice has no extra effect. */
  public async add(manager: EntityManager, user_id: string, business_id: string): Promise<void> {
    await manager
      .createQueryBuilder()
      .insert()
      .into(Favorite)
      .values({ user_id, business_id })
      .orIgnore()
      .execute();
  }

  public async remove(manager: EntityManager, user_id: string, business_id: string): Promise<void> {
    await manager.delete(Favorite, { user_id, business_id });
  }

  public async removeByUser(manager: EntityManager, user_id: string): Promise<void> {
    await manager.delete(Favorite, { user_id });
  }
}
