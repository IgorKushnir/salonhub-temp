import { Injectable } from '@nestjs/common';
import { type CatalogTree, CatalogTreeSchema, type Locale, localizeName } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { inCategory } from '../business/category-match';
import { Category, ProcedureGroup } from '../database/entities';

@Injectable()
export class CatalogService {
  constructor(private readonly dataSource: DataSource) {}

  /** Active nodes only: an inactive one also hides everything below it. */
  async tree(locale: Locale): Promise<CatalogTree> {
    const { manager } = this.dataSource;
    const active = { where: { is_active: true }, order: { sort: 'ASC', slug: 'ASC' } } as const;
    const [categories, groups] = await Promise.all([
      manager.find(Category, active),
      manager.find(ProcedureGroup, active),
    ]);
    const node = <T extends { name: Category['name'] }>(value: T) => ({
      ...value,
      name: localizeName(value.name, locale),
    });
    return CatalogTreeSchema.parse(
      categories.map((category) => ({
        ...node(category),
        groups: groups.filter((group) => group.category_id === category.id).map(node),
      })),
    );
  }

  /** Slugs of the active categories in which the public search finds a business of the city. */
  async withBusinesses(city: string): Promise<string[]> {
    const rows = (await this.dataSource.query(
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
    )) as { slug: string }[];
    return rows.map(({ slug }) => slug);
  }
}
