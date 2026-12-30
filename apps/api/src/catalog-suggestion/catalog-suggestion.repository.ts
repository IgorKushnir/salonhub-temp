import { Injectable } from '@nestjs/common';
import { type EntityManager, IsNull } from 'typeorm';
import type { PageParams } from '../common/types/query.types';
import { CatalogSuggestion } from '../database/entities';

const node = { id: true, name: true } as const;

@Injectable()
export class CatalogSuggestionRepository {
  /** With what was suggested and what came of it, newest first; one when `id` is given. */
  public findOfBusiness(
    manager: EntityManager,
    where: { business_id: string; id?: string },
  ): Promise<CatalogSuggestion[]> {
    return manager.find(CatalogSuggestion, {
      where,
      relations: {
        category: true,
        nearest_category: true,
        result_category: true,
        result_group: { category: true },
      },
      order: { created_at: 'DESC', id: 'ASC' },
    });
  }

  public findInBusiness(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<CatalogSuggestion | null> {
    return manager.findOneBy(CatalogSuggestion, { id, business_id });
  }

  /** Not of a deleted business. */
  public findById(manager: EntityManager, id: string): Promise<CatalogSuggestion | null> {
    return manager.findOneBy(CatalogSuggestion, { id, business: { deleted_at: IsNull() } });
  }

  /** The oldest first, with only the names of the businesses and the categories. */
  public findPendingPage(
    manager: EntityManager,
    { page, page_size }: PageParams,
  ): Promise<[CatalogSuggestion[], number]> {
    return manager.findAndCount(CatalogSuggestion, {
      where: { status: 'PENDING', business: { deleted_at: IsNull() } },
      relations: { business: true, category: true, nearest_category: true },
      select: {
        id: true,
        kind: true,
        name: true,
        comment: true,
        created_at: true,
        business: node,
        category: node,
        nearest_category: node,
      },
      order: { created_at: 'ASC', id: 'ASC' },
      take: page_size,
      skip: (page - 1) * page_size,
    });
  }

  public countPending(manager: EntityManager, business_id: string): Promise<number> {
    return manager.countBy(CatalogSuggestion, { business_id, status: 'PENDING' });
  }

  public lockById(manager: EntityManager, id: string): Promise<CatalogSuggestion | null> {
    return manager.findOne(CatalogSuggestion, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
  }

  public create(
    manager: EntityManager,
    values: Partial<CatalogSuggestion>,
  ): Promise<CatalogSuggestion> {
    return manager.save(manager.create(CatalogSuggestion, values));
  }

  public async update(
    manager: EntityManager,
    id: string,
    values: Partial<CatalogSuggestion>,
  ): Promise<void> {
    await manager.update(CatalogSuggestion, id, values);
  }
}
