import { Injectable } from '@nestjs/common';
import {
  type CatalogSuggestion as SuggestionView,
  CatalogSuggestionSchema,
  MAX_PENDING_SUGGESTIONS,
} from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { conflict, unprocessable } from '../common/errors';
import { CatalogSuggestion, Category, ProcedureGroup } from '../database/entities';
import { violatedUnique } from '../database/unique-violation';
import { assertCanManage } from '../employee/permissions';
import type { CreateCatalogSuggestionDto } from './dto/catalog-suggestion.dto';

/** The database decides which of two equal suggestions is the first. */
function alreadySuggested(error: unknown): never {
  if (violatedUnique(error) === 'uq_catalog_suggestions_pending') {
    throw conflict('ALREADY_SUGGESTED', 'This suggestion is already waiting for an answer');
  }
  throw error;
}

/** Suggestions never change the catalog; an admin does. */
@Injectable()
export class CatalogSuggestionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
  ) {}

  /** The suggestions of the business, newest first. */
  async list(user_id: string, business_id: string): Promise<SuggestionView[]> {
    assertCanManage(await this.access.actor(user_id, business_id));
    return this.views(this.dataSource.manager, { business_id });
  }

  create(
    user_id: string,
    business_id: string,
    dto: CreateCatalogSuggestionDto,
  ): Promise<SuggestionView> {
    return this.dataSource
      .transaction(async (manager) => {
        // The lock also keeps parallel requests within the limit.
        const { actor } = await this.access.enter(manager, user_id, business_id);
        assertCanManage(actor);
        const { category_id, nearest_category_id, name } = dto;
        // A suggestion has exactly one of them.
        const id_in_catalog = category_id ?? nearest_category_id;
        if (!(await manager.existsBy(Category, { id: id_in_catalog, is_active: true })))
          throw unprocessable('CATEGORY_NOT_AVAILABLE', 'The category is not available');
        if (await this.inCatalog(manager, name, category_id)) {
          throw conflict('ALREADY_IN_CATALOG', 'The catalog already has it');
        }
        const pending = { business_id, status: 'PENDING' as const };
        if ((await manager.countBy(CatalogSuggestion, pending)) >= MAX_PENDING_SUGGESTIONS) {
          throw conflict('TOO_MANY_SUGGESTIONS', 'Too many suggestions are waiting for an answer');
        }
        const { id } = await manager.save(
          manager.create(CatalogSuggestion, { ...dto, business_id }),
        );
        const [view] = await this.views(manager, { business_id, id });
        return view!;
      })
      .catch(alreadySuggested);
  }

  /** Compares names in every language, whatever the letter case. */
  private inCatalog(manager: EntityManager, name: string, category_id?: string): Promise<boolean> {
    const nodes = category_id
      ? manager
          .createQueryBuilder(ProcedureGroup, 'node')
          .where('node.category_id = :category_id', { category_id })
      : manager.createQueryBuilder(Category, 'node');
    return nodes
      .andWhere('node.is_active')
      .andWhere(
        `EXISTS (
          SELECT 1 FROM jsonb_each_text(node.name) AS translation
          WHERE lower(btrim(translation.value)) = lower(:name)
        )`,
        { name },
      )
      .getExists();
  }

  private async views(
    manager: EntityManager,
    where: { business_id: string; id?: string },
  ): Promise<SuggestionView[]> {
    const suggestions = await manager.find(CatalogSuggestion, {
      where,
      relations: {
        category: true,
        nearest_category: true,
        result_category: true,
        result_group: { category: true },
      },
      order: { created_at: 'DESC', id: 'ASC' },
    });
    return suggestions.map(({ result_category, result_group, ...suggestion }) => {
      const category = result_group?.category ?? result_category;
      return CatalogSuggestionSchema.parse({
        ...suggestion,
        result: category ? { category, group: result_group ?? null } : null,
        created_at: suggestion.created_at.toISOString(),
      });
    });
  }
}
