import { Injectable } from '@nestjs/common';
import {
  type AdminSuggestion,
  AdminSuggestionSchema,
  type Paginated,
  type SuggestionDecision,
} from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { CatalogSuggestionRepository } from '../catalog-suggestion/catalog-suggestion.repository';
import { CatalogRepository } from '../catalog/catalog.repository';
import { conflict, notFound, unprocessable } from '../common/errors';
import { CatalogSuggestion } from '../database/entities';
import { otherGroup } from '../database/seed-data';
import { violatedUnique } from '../database/unique-violation';
import { ProcedureRepository } from '../procedure/procedure.repository';
import type { PaginationDto } from './dto/admin.dto';
import type { CatalogAddition, SuggestionResult } from './types/admin-suggestion.types';

const categoryResult = (id: string): SuggestionResult => ({
  result_category_id: id,
  result_group_id: null,
});
const groupResult = (id: string): SuggestionResult => ({
  result_category_id: null,
  result_group_id: id,
});

const SLUG_CONSTRAINTS = ['uq_categories_slug', 'uq_procedure_groups_category_id_slug'];
function slugTaken(error: unknown): never {
  if (SLUG_CONSTRAINTS.includes(violatedUnique(error) ?? '')) {
    throw conflict('SLUG_TAKEN', 'The slug is taken');
  }
  throw error;
}

/** The only place where the running application changes the catalog. */
@Injectable()
export class AdminSuggestionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly catalogSuggestionRepository: CatalogSuggestionRepository,
    private readonly catalogRepository: CatalogRepository,
    private readonly procedureRepository: ProcedureRepository,
  ) {}

  /** The oldest first. Of the business only the name: it may be a draft nobody else has seen. */
  public async listPending({
    page,
    page_size,
  }: PaginationDto): Promise<Paginated<AdminSuggestion>> {
    const [suggestions, total] = await this.catalogSuggestionRepository.findPendingPage(
      this.dataSource.manager,
      { page, page_size },
    );
    const items = suggestions.map((suggestion) =>
      AdminSuggestionSchema.parse({
        ...suggestion,
        created_at: suggestion.created_at.toISOString(),
      }),
    );
    return { items, total, page, page_size };
  }

  /**
   * Answers a suggestion once and moves the procedures that wait for it. A refusal changes nothing.
   * The business is locked before the suggestion, as when a procedure is saved: a procedure saved at
   * the same moment is either moved here or already sees the answer.
   */
  public decide(
    admin_id: string,
    id: string,
    decision: SuggestionDecision,
    now = new Date(),
  ): Promise<void> {
    return this.dataSource
      .transaction(async (manager) => {
        const found = await this.catalogSuggestionRepository.findById(manager, id);
        if (!found) throw notFound('Suggestion');
        await this.access.lock(manager, found.business_id);
        const suggestion = await this.catalogSuggestionRepository.lockById(manager, id);
        if (!suggestion) throw notFound('Suggestion');
        if (suggestion.status !== 'PENDING') {
          throw conflict('SUGGESTION_DECIDED', 'The suggestion was already answered');
        }
        const answer = { decided_at: now, decided_by: admin_id };
        if (decision.action === 'REJECT') {
          const { reason } = decision;
          await this.catalogSuggestionRepository.update(manager, id, {
            ...answer,
            status: 'REJECTED',
            reason,
          });
          return;
        }
        const result =
          decision.action === 'ADD'
            ? await this.add(manager, suggestion, decision)
            : await this.findExisting(manager, suggestion, decision.target_id);
        await this.catalogSuggestionRepository.update(manager, id, {
          ...answer,
          status: 'APPROVED',
          ...result,
        });
        await this.moveProcedures(manager, id, result);
      })
      .catch(slugTaken);
  }

  /** Also inactive and deleted ones, so that no link to an approved suggestion is left. */
  private async moveProcedures(
    manager: EntityManager,
    suggestion_id: string,
    { result_category_id, result_group_id }: SuggestionResult,
  ): Promise<void> {
    let group_id = result_group_id;
    if (result_category_id) {
      const other = await this.catalogRepository.findOtherGroup(manager, result_category_id);
      if (other?.is_active) group_id = other.id;
    }
    if (!group_id) throw unprocessable('RESULT_NOT_AVAILABLE', 'This entry cannot be used');
    await this.procedureRepository.moveFromSuggestion(manager, suggestion_id, group_id);
  }

  private add(
    manager: EntityManager,
    { category_id }: CatalogSuggestion,
    { name, slug }: CatalogAddition,
  ): Promise<SuggestionResult> {
    return category_id
      ? this.addGroup(manager, category_id, { name, slug })
      : this.addCategory(manager, { name, slug });
  }

  /** At the end of the catalog, with the group `other`: a category without groups is of no use. */
  private async addCategory(
    manager: EntityManager,
    node: CatalogAddition,
  ): Promise<SuggestionResult> {
    await this.catalogRepository.lockCategoryOrder(manager);
    const last = await this.catalogRepository.findLastCategorySort(manager);
    const { id } = await this.catalogRepository.createCategory(manager, {
      ...node,
      sort: (last ?? -1) + 1,
    });
    await this.catalogRepository.createGroup(manager, { ...otherGroup, category_id: id });
    return categoryResult(id);
  }

  /** At the end of the category, but before `other`. */
  private async addGroup(
    manager: EntityManager,
    category_id: string,
    node: CatalogAddition,
  ): Promise<SuggestionResult> {
    const category = await this.catalogRepository.lockActiveCategory(manager, category_id);
    if (!category) throw unprocessable('CATEGORY_NOT_AVAILABLE', 'The category is not available');
    const last = await this.catalogRepository.findLastGroupSort(manager, category_id);
    // Never on the place of `other`, however many groups there are.
    const sort = Math.min((last ?? -1) + 1, otherGroup.sort - 1);
    const { id } = await this.catalogRepository.createGroup(manager, {
      ...node,
      category_id,
      sort,
    });
    return groupResult(id);
  }

  /** An active entry of the same kind. A group may be in another category than suggested. */
  private async findExisting(
    manager: EntityManager,
    { kind }: CatalogSuggestion,
    id: string,
  ): Promise<SuggestionResult> {
    const found =
      kind === 'CATEGORY'
        ? await this.catalogRepository.existsActiveCategory(manager, id)
        : await this.catalogRepository.existsActiveGroup(manager, id);
    if (!found) throw unprocessable('RESULT_NOT_AVAILABLE', 'This entry cannot be used');
    return kind === 'CATEGORY' ? categoryResult(id) : groupResult(id);
  }
}
