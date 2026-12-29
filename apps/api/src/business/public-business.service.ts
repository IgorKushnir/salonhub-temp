import { Injectable } from '@nestjs/common';
import {
  type BusinessCard,
  BusinessCardSchema,
  type BusinessQuery,
  MAX_CARD_PROCEDURES,
  type Paginated,
  POPULAR_START,
  type PublicBusinessDetails,
  PublicBusinessDetailsSchema,
  searchWords,
} from '@salonhub/shared';
import { DataSource, In, IsNull } from 'typeorm';
import { notFound } from '../common/errors';
import {
  Business,
  BusinessLocation,
  BusinessSlugRedirect,
  BusinessWorkingHour,
  Employee,
  Media,
  Procedure,
} from '../database/entities';
import { ProcedureService } from '../procedure/procedure.service';
import { inCategory } from './category-match';

const KIND_ORDER = ['LOGO', 'COVER', 'GALLERY'];

type CardRow = Omit<BusinessCard, 'image' | 'procedures'>;

/** What anybody may read, without an account. The answers never depend on who asks. */
@Injectable()
export class PublicBusinessService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly procedures: ProcedureService,
  ) {}

  /**
   * Published businesses by place, category and text, nearest first with `near`. Three queries
   * whatever the size of the page. An unknown city, district, category or word finds nothing.
   * With `ids` only those businesses are looked at.
   */
  async search(query: BusinessQuery, ids?: string[]): Promise<Paginated<BusinessCard>> {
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
    const rows = (await this.dataSource.query(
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
    )) as { total: number; item: CardRow | null }[];
    const items = rows.flatMap(({ item }) => item ?? []);
    const total = rows[0]!.total;
    const [images, procedures] = await this.cardParts(
      items.map((item) => item.id),
      category,
    );
    return {
      items: items.map((item) =>
        BusinessCardSchema.parse({
          ...item,
          image: images.find((image) => image.owner_id === item.id) ?? null,
          procedures: procedures.filter((procedure) => procedure.business_id === item.id),
        }),
      ),
      total,
      page,
      page_size,
    };
  }

  /** One image per business, and the first procedures: those of the chosen category go first. */
  private cardParts(ids: string[], category?: string) {
    return Promise.all([
      this.dataSource.query(
        `SELECT DISTINCT ON ("owner_id") * FROM "media"
         WHERE "owner_type" = 'BUSINESS' AND "owner_id" = ANY($1) AND "kind" IN ('COVER', 'GALLERY')
         ORDER BY "owner_id", "kind" = 'COVER' DESC, "sort", "id"`,
        [ids],
      ) as Promise<{ owner_id: string }[]>,
      this.dataSource.query(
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
      ) as Promise<{ business_id: string }[]>,
    ]);
  }

  /**
   * The public details by the current or an earlier address. The answer has the current slug, so
   * the page can lead there.
   */
  async details(slug: string): Promise<PublicBusinessDetails> {
    const { manager } = this.dataSource;
    const id = await this.idOf(slug);
    const [business, location, working_hours, procedures, employees, bookable] = await Promise.all([
      manager.findOne(Business, {
        where: { id, status: 'PUBLISHED' },
        relations: { category: true },
      }),
      manager.findOne(BusinessLocation, {
        where: { business_id: id },
        relations: { city: true, district: true },
      }),
      manager.find(BusinessWorkingHour, {
        where: { business_id: id },
        order: { weekday: 'ASC' },
      }),
      manager.find(Procedure, {
        where: { business_id: id, status: 'ACTIVE' },
        relations: { group: { category: true } },
        order: {
          group: { category: { sort: 'ASC', slug: 'ASC' }, sort: 'ASC', slug: 'ASC' },
          name: 'ASC',
          id: 'ASC',
        },
      }),
      manager.find(Employee, {
        where: { business_id: id, bookable: true, is_active: true, deleted_at: IsNull() },
        order: { first_name: 'ASC', last_name: 'ASC', id: 'ASC' },
      }),
      this.procedures.listBookable(id),
    ]);
    // It may have been hidden since the address was looked up.
    if (!business || !location) throw notFound('Business');
    const media = await manager.find(Media, {
      where: [
        { owner_type: 'BUSINESS', owner_id: id },
        { owner_type: 'PROCEDURE', owner_id: In(procedures.map((procedure) => procedure.id)) },
        { owner_type: 'EMPLOYEE', owner_id: In(employees.map((employee) => employee.id)) },
      ],
      order: { sort: 'ASC', id: 'ASC' },
    });
    const imagesOf = (owner_id: string) => media.filter((image) => image.owner_id === owner_id);
    return PublicBusinessDetailsSchema.parse({
      ...business,
      location,
      working_hours,
      images: imagesOf(id).sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)),
      procedures: procedures.map((procedure) => ({
        ...procedure,
        category: procedure.group!.category,
        images: imagesOf(procedure.id),
        is_bookable: bookable.some(({ id }) => id === procedure.id),
      })),
      employees: employees.map((employee) => ({
        ...employee,
        avatar: imagesOf(employee.id)[0] ?? null,
      })),
    });
  }

  /** The public business with this address now, or else the one that had it before. */
  async idOf(slug: string): Promise<string> {
    const { manager } = this.dataSource;
    const current = await manager.findOne(Business, {
      select: { id: true },
      where: { slug, status: 'PUBLISHED' },
    });
    if (current) return current.id;
    const earlier = await manager.findOneBy(BusinessSlugRedirect, {
      slug,
      business: { status: 'PUBLISHED' },
    });
    if (!earlier) throw notFound('Business');
    return earlier.business_id;
  }
}
