import { Injectable } from '@nestjs/common';
import { type EntityManager, LessThan } from 'typeorm';
import { inCategory } from '../business/category-match';
import { Category, ProcedureGroup } from '../database/entities';
import { otherGroup } from '../database/seed-data';

const ACTIVE = { where: { is_active: true }, order: { sort: 'ASC', slug: 'ASC' } } as const;

/** The two levels of the catalog: categories and their groups. */
@Injectable()
export class CatalogRepository {
  public findActiveCategories(manager: EntityManager): Promise<Category[]> {
    return manager.find(Category, ACTIVE);
  }

  public findActiveGroups(manager: EntityManager): Promise<ProcedureGroup[]> {
    return manager.find(ProcedureGroup, ACTIVE);
  }

  /** Slugs of the active categories in which the public search finds a business of the city. */
  public async findSlugsWithBusinesses(manager: EntityManager, city: string): Promise<string[]> {
    const rows = await manager.query<{ slug: string }[]>(
      `SELECT "category"."slug" FROM "categories" AS "category"
       WHERE "category"."is_active" AND EXISTS (
         SELECT 1 FROM "businesses" AS "business"
         JOIN "business_locations" AS "location" ON "location"."business_id" = "business"."id"
         JOIN "cities" AS "city" ON "city"."id" = "location"."city_id"
         WHERE "business"."status" = 'PUBLISHED' AND "city"."slug" = $1 AND "city"."is_active"
           AND ${inCategory('"business"', '"category"."id"')}
       )
       ORDER BY "category"."sort", "category"."slug"`,
      [city],
    );
    return rows.map(({ slug }) => slug);
  }

  public existsActiveCategory(manager: EntityManager, id: string): Promise<boolean> {
    return manager.existsBy(Category, { id, is_active: true });
  }

  /** An active group of an active category. */
  public existsActiveGroup(manager: EntityManager, id: string): Promise<boolean> {
    return manager.existsBy(ProcedureGroup, {
      id,
      is_active: true,
      category: { is_active: true },
    });
  }

  /**
   * Whether an active category, or a group of the given one, has this name. Compares names in every
   * language, whatever the letter case.
   */
  public existsByName(
    manager: EntityManager,
    name: string,
    category_id?: string,
  ): Promise<boolean> {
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

  /** The group `other` of a category, active or not, for procedures without a group of their own. */
  public findOtherGroup(
    manager: EntityManager,
    category_id: string,
  ): Promise<ProcedureGroup | null> {
    return manager.findOneBy(ProcedureGroup, { category_id, slug: otherGroup.slug });
  }

  public lockActiveCategory(manager: EntityManager, id: string): Promise<Category | null> {
    return manager.findOne(Category, {
      where: { id, is_active: true },
      lock: { mode: 'for_no_key_update' },
    });
  }

  /** Until the end of the transaction. Two additions at once would otherwise get the same place. */
  public async lockCategoryOrder(manager: EntityManager): Promise<void> {
    await manager.query(`SELECT pg_advisory_xact_lock(hashtext('salonhub-categories'))`);
  }

  public findLastCategorySort(manager: EntityManager): Promise<number | null> {
    return manager.maximum(Category, 'sort', {});
  }

  /** The last place before the group `other`. */
  public findLastGroupSort(manager: EntityManager, category_id: string): Promise<number | null> {
    return manager.maximum(ProcedureGroup, 'sort', {
      category_id,
      sort: LessThan(otherGroup.sort),
    });
  }

  public createCategory(manager: EntityManager, values: Partial<Category>): Promise<Category> {
    return manager.save(manager.create(Category, values));
  }

  public createGroup(
    manager: EntityManager,
    values: Partial<ProcedureGroup>,
  ): Promise<ProcedureGroup> {
    return manager.save(manager.create(ProcedureGroup, values));
  }
}
