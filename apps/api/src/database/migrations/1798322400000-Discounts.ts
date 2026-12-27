import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Ready discounts of a business, chosen when a visit is completed. */
export class Discounts1798322400000 implements MigrationInterface {
  name = 'Discounts1798322400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "discounts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "business_id" uuid NOT NULL,
        "name" text NOT NULL,
        "type" text NOT NULL,
        "size" integer NOT NULL,
        "currency" text,
        "position" integer NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_discounts" PRIMARY KEY ("id"),
        CONSTRAINT "fk_discounts_business_id"
          FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE,
        CONSTRAINT "uq_discounts_business_name" UNIQUE ("business_id", "name"),
        CONSTRAINT "ck_discounts_type" CHECK ("type" IN ('PERCENT', 'FIXED_AMOUNT')),
        CONSTRAINT "ck_discounts_name" CHECK ("name" = btrim("name") AND char_length("name") BETWEEN 1 AND 80),
        CONSTRAINT "ck_discounts_size" CHECK (
          CASE WHEN "type" = 'PERCENT'
            THEN "size" BETWEEN 1 AND 100 AND "currency" IS NULL
            ELSE "size" > 0 AND "currency" IS NOT NULL END
        )
      );
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "discounts";`);
  }
}
