import type { MigrationInterface, QueryRunner } from 'typeorm';

const RENAMED = [
  {
    slug: 'hair',
    before: { en: 'Hair', ua: 'Волосся' },
    after: { en: 'Hairdressing', ua: 'Перукарські послуги' },
  },
  {
    slug: 'nails',
    before: { en: 'Nails', ua: 'Нігті' },
    after: { en: 'Nail services', ua: 'Нігтьовий сервіс' },
  },
];
const ORDER = [
  { slug: 'hair', before: 0, after: 8 },
  { slug: 'nails', before: 1, after: 0 },
  { slug: 'brows-and-lashes', before: 2, after: 3 },
];

/** Deleted businesses, the new category names and order, and the details of cities. */
export class BusinessManagement1798293600000 implements MigrationInterface {
  name = 'BusinessManagement1798293600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "businesses"
        ADD "deleted_at" timestamptz,
        ADD CONSTRAINT "ck_businesses_deleted" CHECK ("deleted_at" IS NULL OR "status" = 'HIDDEN'),
        DROP CONSTRAINT "uq_businesses_slug";
      CREATE UNIQUE INDEX "uq_businesses_slug" ON "businesses" ("slug") WHERE "deleted_at" IS NULL;
      ALTER TABLE "cities"
        ADD "katottg_code" text,
        ADD "region" jsonb,
        ADD "center" geography(Point,4326),
        ADD "population" integer,
        ADD CONSTRAINT "uq_cities_katottg_code" UNIQUE ("katottg_code");
    `);
    await this.updateCategories(queryRunner, 'before', 'after');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await this.updateCategories(queryRunner, 'after', 'before');
    await queryRunner.query(`
      ALTER TABLE "cities"
        DROP CONSTRAINT "uq_cities_katottg_code",
        DROP "katottg_code",
        DROP "region",
        DROP "center",
        DROP "population";
      -- The old constraint covers all rows, so an address used again needs another value.
      UPDATE "businesses" AS "deleted"
        SET "slug" = rtrim(left("slug", 43), '-') || '-' || "id"
        WHERE "deleted_at" IS NOT NULL AND EXISTS (
          SELECT 1 FROM "businesses" AS "other"
          WHERE "other"."slug" = "deleted"."slug" AND "other"."id" <> "deleted"."id"
        );
      DROP INDEX "uq_businesses_slug";
      ALTER TABLE "businesses"
        ADD CONSTRAINT "uq_businesses_slug" UNIQUE ("slug"),
        DROP CONSTRAINT "ck_businesses_deleted",
        DROP "deleted_at";
    `);
  }

  /** Names that an admin has changed are kept. */
  private async updateCategories(
    queryRunner: QueryRunner,
    from: 'before' | 'after',
    to: 'before' | 'after',
  ): Promise<void> {
    for (const { slug, ...names } of RENAMED) {
      await queryRunner.query(
        `UPDATE "categories" SET "name" = $1::jsonb WHERE "slug" = $2 AND "name" = $3::jsonb`,
        [JSON.stringify(names[to]), slug, JSON.stringify(names[from])],
      );
    }
    for (const { slug, ...sort } of ORDER) {
      await queryRunner.query(`UPDATE "categories" SET "sort" = $1 WHERE "slug" = $2`, [
        sort[to],
        slug,
      ]);
    }
  }
}
