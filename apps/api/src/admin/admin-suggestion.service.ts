import { Injectable } from '@nestjs/common';
import {
  type AdminSuggestion,
  AdminSuggestionSchema,
  type Paginated,
  type SuggestionDecision,
} from '@salonhub/shared';
import { DataSource, type EntityManager, IsNull, LessThan } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { findOtherGroup } from '../catalog-suggestion/other-group';
import { conflict, notFound, unprocessable } from '../common/errors';
import { CatalogSuggestion, Category, Procedure, ProcedureGroup } from '../database/entities';
import { otherGroup } from '../database/seed-data';
import { violatedUnique } from '../database/unique-violation';
import type { PaginationDto } from './dto/admin.dto';

type Addition = Omit<Extract<SuggestionDecision, { action: 'ADD' }>, 'action'>;
/** What the business should use, new or already existing. */
type Result = Pick<CatalogSuggestion, 'result_category_id' | 'result_group_id'>;
const categoryResult = (id: string): Result => ({ result_category_id: id, result_group_id: null });
const groupResult = (id: string): Result => ({ result_category_id: null, result_group_id: id });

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
  ) {}

  /** The oldest first. Of the business only the name: it may be a draft nobody else has seen. */
  async listPending({ page, page_size }: PaginationDto): Promise<Paginated<AdminSuggestion>> {
    const node = { id: true, name: true } as const;
    const [suggestions, total] = await this.dataSource.manager.findAndCount(CatalogSuggestion, {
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
  decide(
    admin_id: string,
    id: string,
    decision: SuggestionDecision,
    now = new Date(),
  ): Promise<void> {
    return this.dataSource
      .transaction(async (manager) => {
        const live = { id, business: { deleted_at: IsNull() } };
        const found = await manager.findOneBy(CatalogSuggestion, live);
        if (!found) throw notFound('Suggestion');
        await this.access.lock(manager, found.business_id);
        const suggestion = await manager.findOne(CatalogSuggestion, {
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!suggestion) throw notFound('Suggestion');
        if (suggestion.status !== 'PENDING') {
          throw conflict('SUGGESTION_DECIDED', 'The suggestion was already answered');
        }
        const answer = { decided_at: now, decided_by: admin_id };
        if (decision.action === 'REJECT') {
          const { reason } = decision;
          await manager.update(CatalogSuggestion, id, { ...answer, status: 'REJECTED', reason });
          return;
        }
        const result =
          decision.action === 'ADD'
            ? await this.add(manager, suggestion, decision)
            : await this.findExisting(manager, suggestion, decision.target_id);
        await manager.update(CatalogSuggestion, id, { ...answer, status: 'APPROVED', ...result });
        await this.moveProcedures(manager, id, result);
      })
      .catch(slugTaken);
  }

  /** Also inactive and deleted ones, so that no link to an approved suggestion is left. */
  private async moveProcedures(
    manager: EntityManager,
    suggestion_id: string,
    { result_category_id, result_group_id }: Result,
  ): Promise<void> {
    let group_id = result_group_id;
    if (result_category_id) {
      const other = await findOtherGroup(manager, result_category_id);
      if (other?.is_active) group_id = other.id;
    }
    if (!group_id) throw unprocessable('RESULT_NOT_AVAILABLE', 'This entry cannot be used');
    await manager.update(Procedure, { suggestion_id }, { group_id, suggestion_id: null });
  }

  private add(
    manager: EntityManager,
    { category_id }: CatalogSuggestion,
    { name, slug }: Addition,
  ): Promise<Result> {
    return category_id
      ? this.addGroup(manager, category_id, { name, slug })
      : this.addCategory(manager, { name, slug });
  }

  /** At the end of the catalog, with the group `other`: a category without groups is of no use. */
  private async addCategory(manager: EntityManager, node: Addition): Promise<Result> {
    // Two additions at once would otherwise get the same place.
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext('salonhub-categories'))`);
    const last = await manager.maximum(Category, 'sort', {});
    const { id } = await manager.save(
      manager.create(Category, { ...node, sort: (last ?? -1) + 1 }),
    );
    await manager.insert(ProcedureGroup, { ...otherGroup, category_id: id });
    return categoryResult(id);
  }

  /** At the end of the category, but before `other`. */
  private async addGroup(
    manager: EntityManager,
    category_id: string,
    node: Addition,
  ): Promise<Result> {
    const category = await manager.findOne(Category, {
      where: { id: category_id, is_active: true },
      lock: { mode: 'for_no_key_update' },
    });
    if (!category) throw unprocessable('CATEGORY_NOT_AVAILABLE', 'The category is not available');
    const before = { category_id, sort: LessThan(otherGroup.sort) };
    const last = await manager.maximum(ProcedureGroup, 'sort', before);
    // Never on the place of `other`, however many groups there are.
    const sort = Math.min((last ?? -1) + 1, otherGroup.sort - 1);
    const { id } = await manager.save(
      manager.create(ProcedureGroup, { ...node, category_id, sort }),
    );
    return groupResult(id);
  }

  /** An active entry of the same kind. A group may be in another category than suggested. */
  private async findExisting(
    manager: EntityManager,
    { kind }: CatalogSuggestion,
    id: string,
  ): Promise<Result> {
    const found =
      kind === 'CATEGORY'
        ? await manager.existsBy(Category, { id, is_active: true })
        : await manager.existsBy(ProcedureGroup, {
            id,
            is_active: true,
            category: { is_active: true },
          });
    if (!found) throw unprocessable('RESULT_NOT_AVAILABLE', 'This entry cannot be used');
    return kind === 'CATEGORY' ? categoryResult(id) : groupResult(id);
  }
}
