import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Catalog1767225603000 implements MigrationInterface {
  name = 'Catalog1767225603000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "slug" text NOT NULL,
        "name" jsonb NOT NULL,
        "sort" integer NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "uq_categories_slug" UNIQUE ("slug"),
        CONSTRAINT "pk_categories" PRIMARY KEY ("id")
      );
      CREATE TABLE "procedure_groups" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "category_id" uuid NOT NULL,
        "slug" text NOT NULL,
        "name" jsonb NOT NULL,
        "sort" integer NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "uq_procedure_groups_category_id_slug" UNIQUE ("category_id", "slug"),
        CONSTRAINT "pk_procedure_groups" PRIMARY KEY ("id")
      );
      CREATE TABLE "procedure_templates" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "group_id" uuid NOT NULL,
        "slug" text NOT NULL,
        "name" jsonb NOT NULL,
        "sort" integer NOT NULL DEFAULT 0,
        "is_active" boolean NOT NULL DEFAULT true,
        "suggested_duration_min" integer,
        CONSTRAINT "uq_procedure_templates_group_id_slug" UNIQUE ("group_id", "slug"),
        CONSTRAINT "ck_procedure_templates_duration" CHECK ("suggested_duration_min" > 0),
        CONSTRAINT "pk_procedure_templates" PRIMARY KEY ("id")
      );
      CREATE TABLE "procedures" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "business_id" uuid NOT NULL,
        "template_id" uuid,
        "custom_name" text,
        "group_id" uuid NOT NULL,
        "duration_min" integer NOT NULL,
        "buffer_after_min" integer NOT NULL DEFAULT 0,
        "price" integer,
        "price_type" text NOT NULL,
        "online_booking" boolean NOT NULL DEFAULT true,
        "status" text NOT NULL,
        CONSTRAINT "ck_procedures_price" CHECK (CASE WHEN "price_type" = 'FREE' THEN "price" IS NULL ELSE "price" IS NOT NULL AND "price" > 0 END),
        CONSTRAINT "ck_procedures_times" CHECK ("duration_min" > 0 AND "buffer_after_min" >= 0),
        CONSTRAINT "ck_procedures_name" CHECK ("template_id" IS NOT NULL OR "custom_name" IS NOT NULL),
        CONSTRAINT "ck_procedures_status" CHECK ("status" IN ('ACTIVE', 'PENDING', 'INACTIVE')),
        CONSTRAINT "ck_procedures_price_type" CHECK ("price_type" IN ('FIXED', 'FROM', 'FREE')),
        CONSTRAINT "pk_procedures" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_procedures_business_id" ON "procedures" ("business_id");
      CREATE INDEX "ix_procedures_group_id" ON "procedures" ("group_id");
      ALTER TABLE "businesses"
        ADD CONSTRAINT "fk_businesses_category_id"
        FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT;
      ALTER TABLE "procedure_groups"
        ADD CONSTRAINT "fk_procedure_groups_category_id"
        FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT;
      ALTER TABLE "procedure_templates"
        ADD CONSTRAINT "fk_procedure_templates_group_id"
        FOREIGN KEY ("group_id") REFERENCES "procedure_groups"("id") ON DELETE RESTRICT;
      ALTER TABLE "procedures"
        ADD CONSTRAINT "fk_procedures_business_id"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;
      ALTER TABLE "procedures"
        ADD CONSTRAINT "fk_procedures_template_id"
        FOREIGN KEY ("template_id") REFERENCES "procedure_templates"("id") ON DELETE RESTRICT;
      ALTER TABLE "procedures"
        ADD CONSTRAINT "fk_procedures_group_id"
        FOREIGN KEY ("group_id") REFERENCES "procedure_groups"("id") ON DELETE RESTRICT;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "businesses" DROP CONSTRAINT "fk_businesses_category_id";
      DROP TABLE "procedures";
      DROP TABLE "procedure_templates";
      DROP TABLE "procedure_groups";
      DROP TABLE "categories";
    `);
  }
}
