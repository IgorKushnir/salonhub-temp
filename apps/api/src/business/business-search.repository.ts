import { Injectable } from '@nestjs/common';
import {
  type BusinessQuery,
  MAX_CARD_PROCEDURES,
  POPULAR_START,
  searchWords,
} from '@salonhub/shared';
import type { EntityManager } from 'typeorm';
import { inCategory } from './category-match';
import type { CardRow } from './types/business-search.types';

/** The queries of the public list of businesses. */
@Injectable()
export class BusinessSearchRepository {
  /**
   * One page of published businesses and their total. An unknown city, district, category or word
   * finds nothing. With `ids` only those businesses are looked at.
   */
  public async search(
    manager: EntityManager,
    query: BusinessQuery,
    ids?: string[],
  ): Promise<{ items: CardRow[]; total: number }> {
    const { city, district, category, near, q, sort, page, page_size } = query;
    const values: unknown[] = [];
    const param = (value: unknown) => `$${values.push(value)}`;

    const where = [`"business"."status" = 'PUBLISHED'`];
    if (ids) where.push(`"business"."id" = ANY(${param(ids)})`);
    if (city) where.push(`"city"."slug" = ${param(city)} AND "city"."is_active"`);
    if (district) {
      where.push(`"location"."district_id" IN (
        SELECT "id" FROM "districts"
        WHERE "city_id" = "location"."city_id" AND "slug" = ${param(district)})`);
    }
    const category_id =
      category &&
      `(SELECT "id" FROM "categories" WHERE "slug" = ${param(category)} AND "is_active")`;
    if (category_id) where.push(inCategory('"business"', category_id));
    if (q !== undefined) {
      // Only letters and digits are left, so the text cannot contain an operator of the query.
      const words = searchWords(q).map((word) => `'${word}':*`);
      where.push(
        words.length ? `"search"."words" @@ CAST(${param(words.join(' & '))} AS tsquery)` : 'false',
      );
    }

    let order: string;
    if (near) {
      const point = `CAST(ST_SetSRID(ST_MakePoint(${param(near.lng)}, ${param(near.lat)}), 4326) AS geography)`;
      where.push(`ST_DWithin("location"."geo", ${point}, ${param(near.radius_m)})`);
      order = `ST_Distance("location"."geo", ${point})`;
    } else if (sort === 'new') {
      order = `"business"."published_at" DESC NULLS LAST`;
    } else {
      const { rating, reviews } = POPULAR_START;
      order = `("business"."rating_avg" * "business"."reviews_count" + ${rating * reviews})
          / ("business"."reviews_count" + ${reviews}) DESC, "business"."reviews_count" DESC`;
    }

    // The total is also needed for a page after the last one, so it is joined with the page.
    const rows = await manager.query<{ total: number; item: CardRow | null }[]>(
      `WITH "found" AS (
         SELECT "business"."id",
           row_number() OVER (ORDER BY ${order}, "business"."id") AS "position"
         FROM "businesses" AS "business"
         JOIN "business_locations" AS "location" ON "location"."business_id" = "business"."id"
         JOIN "cities" AS "city" ON "city"."id" = "location"."city_id"
         JOIN "business_search" AS "search" ON "search"."business_id" = "business"."id"
         WHERE ${where.join(' AND ')}
       ), "items" AS (
         SELECT "found"."position", "business"."id", "business"."slug", "business"."name",
           "business"."type", "business"."currency", "business"."reviews_count",
           CAST("business"."rating_avg" AS float8) AS "rating_avg", "location"."address",
           jsonb_build_object('slug', "category"."slug", 'name', "category"."name") AS "category",
           jsonb_build_object('slug', "city"."slug", 'name', "city"."name",
             'region', "city"."region") AS "city"
         FROM (
           SELECT * FROM "found" ORDER BY "position"
           LIMIT ${param(page_size)} OFFSET ${param((page - 1) * page_size)}
         ) AS "found"
         JOIN "businesses" AS "business" ON "business"."id" = "found"."id"
         JOIN "categories" AS "category" ON "category"."id" = "business"."category_id"
         JOIN "business_locations" AS "location" ON "location"."business_id" = "business"."id"
         JOIN "cities" AS "city" ON "city"."id" = "location"."city_id"
       )
       SELECT "count"."total", to_jsonb("items") AS "item"
       FROM (SELECT CAST(count(*) AS int) AS "total" FROM "found") AS "count"
       LEFT JOIN "items" ON true
       ORDER BY "items"."position"`,
      values,
    );
    return { items: rows.flatMap(({ item }) => item ?? []), total: rows[0]!.total };
  }

  /** One image per business. */
  public findCardImages(manager: EntityManager, ids: string[]): Promise<{ owner_id: string }[]> {
    return manager.query(
      `SELECT DISTINCT ON ("owner_id") * FROM "media"
         WHERE "owner_type" = 'BUSINESS' AND "owner_id" = ANY($1) AND "kind" IN ('COVER', 'GALLERY')
         ORDER BY "owner_id", "kind" = 'COVER' DESC, "sort", "id"`,
      [ids],
    );
  }

  /** The first procedures of each business: those of the chosen category go first. */
  public findCardProcedures(
    manager: EntityManager,
    ids: string[],
    category?: string,
  ): Promise<{ business_id: string }[]> {
    return manager.query(
      `SELECT * FROM (
           SELECT "procedure"."id", "procedure"."business_id", "procedure"."name",
             "procedure"."price", "procedure"."price_type",
             row_number() OVER (
               PARTITION BY "procedure"."business_id"
               ORDER BY coalesce("category"."slug" = $2, false) DESC, "procedure"."name",
                 "procedure"."id"
             ) AS "position"
           FROM "procedures" AS "procedure"
           JOIN "procedure_groups" AS "group" ON "group"."id" = "procedure"."group_id"
           JOIN "categories" AS "category" ON "category"."id" = "group"."category_id"
           WHERE "procedure"."business_id" = ANY($1) AND "procedure"."status" = 'ACTIVE'
         ) AS "ranked"
         WHERE "position" <= $3
         ORDER BY "business_id", "position"`,
      [ids, category ?? null, MAX_CARD_PROCEDURES],
    );
  }
}
