import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Typed procedure names instead of templates, inactive and deleted records, suggestions. */
export class ProcedureAndStaffManagement1798297200000 implements MigrationInterface {
  name = 'ProcedureAndStaffManagement1798297200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "procedures" ADD "name" text;
      UPDATE "procedures" AS "procedure" SET "name" = COALESCE(
        "procedure"."custom_name",
        (
          SELECT COALESCE("template"."name"->>"owner"."locale", "template"."name"->>'en')
          FROM "procedure_templates" AS "template", "businesses" AS "business"
          JOIN "users" AS "owner" ON "owner"."id" = "business"."owner_id"
          WHERE "template"."id" = "procedure"."template_id"
            AND "business"."id" = "procedure"."business_id"
        )
      );
      ALTER TABLE "procedures" DROP CONSTRAINT "ck_procedures_status";
      UPDATE "procedures" SET "status" = 'ACTIVE' WHERE "status" = 'PENDING';
      ALTER TABLE "procedures"
        ALTER "name" SET NOT NULL,
        DROP CONSTRAINT "ck_procedures_name",
        DROP "template_id",
        DROP "custom_name",
        ALTER "status" SET DEFAULT 'ACTIVE',
        ADD "deleted_at" timestamptz,
        ADD CONSTRAINT "ck_procedures_status" CHECK ("status" IN ('ACTIVE', 'INACTIVE')),
        ADD CONSTRAINT "ck_procedures_deleted" CHECK ("deleted_at" IS NULL OR "status" = 'INACTIVE');
      DROP TABLE "procedure_templates";

      CREATE TABLE "catalog_suggestions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "business_id" uuid NOT NULL,
        "kind" text NOT NULL,
        "category_id" uuid,
        "name" text NOT NULL,
        "comment" text,
        "status" text NOT NULL DEFAULT 'PENDING',
        "reason" text,
        "result_category_id" uuid,
        "result_group_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "decided_at" timestamptz,
        CONSTRAINT "ck_catalog_suggestions_kind" CHECK ("kind" IN ('CATEGORY', 'GROUP')),
        CONSTRAINT "ck_catalog_suggestions_status" CHECK ("status" IN ('PENDING', 'APPROVED', 'REJECTED')),
        CONSTRAINT "ck_catalog_suggestions_parent" CHECK (("kind" = 'GROUP') = ("category_id" IS NOT NULL)),
        CONSTRAINT "ck_catalog_suggestions_answer" CHECK (CASE "status"
          WHEN 'APPROVED' THEN "decided_at" IS NOT NULL
            AND ("result_category_id" IS NOT NULL) = ("kind" = 'CATEGORY')
            AND ("result_group_id" IS NOT NULL) = ("kind" = 'GROUP')
          WHEN 'REJECTED' THEN "decided_at" IS NOT NULL AND "reason" IS NOT NULL
            AND "result_category_id" IS NULL AND "result_group_id" IS NULL
          ELSE "decided_at" IS NULL AND "reason" IS NULL
            AND "result_category_id" IS NULL AND "result_group_id" IS NULL
        END),
        CONSTRAINT "pk_catalog_suggestions" PRIMARY KEY ("id"),
        CONSTRAINT "fk_catalog_suggestions_business_id"
          FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_catalog_suggestions_category_id"
          FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_catalog_suggestions_result_category_id"
          FOREIGN KEY ("result_category_id") REFERENCES "categories"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_catalog_suggestions_result_group_id"
          FOREIGN KEY ("result_group_id") REFERENCES "procedure_groups"("id") ON DELETE RESTRICT
      );
      CREATE INDEX "ix_catalog_suggestions_business_id" ON "catalog_suggestions" ("business_id");
      -- Case-insensitive uniqueness; TypeORM cannot describe expression indexes.
      CREATE UNIQUE INDEX "uq_catalog_suggestions_pending"
        ON "catalog_suggestions" ("business_id", "kind", "category_id", lower("name"))
        NULLS NOT DISTINCT WHERE "status" = 'PENDING';

      ALTER TABLE "employees"
        ADD "is_active" boolean NOT NULL DEFAULT true,
        ADD "deleted_at" timestamptz,
        ADD CONSTRAINT "ck_employees_owner_active" CHECK ("role" <> 'OWNER' OR "is_active"),
        ADD CONSTRAINT "ck_employees_deleted" CHECK ("deleted_at" IS NULL OR NOT "is_active");
      -- Fails when a user is linked twice in a business: only a person can tell which one is right.
      CREATE UNIQUE INDEX "uq_employees_user"
        ON "employees" ("business_id", "user_id") WHERE "deleted_at" IS NULL;

      -- Only the newest link of an employee stays valid.
      UPDATE "employee_invites" SET "status" = 'REVOKED'
        WHERE "status" = 'PENDING' AND "id" NOT IN (
          SELECT DISTINCT ON ("employee_id") "id" FROM "employee_invites"
          WHERE "status" = 'PENDING'
          ORDER BY "employee_id", "created_at" DESC, "id"
        );
      CREATE UNIQUE INDEX "uq_employee_invites_pending"
        ON "employee_invites" ("employee_id") WHERE "status" = 'PENDING';
    `);
  }

  /** Names move to `custom_name`. Templates come back only with the old seed. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX "uq_employee_invites_pending";
      DROP INDEX "uq_employees_user";
      ALTER TABLE "employees"
        DROP CONSTRAINT "ck_employees_deleted",
        DROP CONSTRAINT "ck_employees_owner_active",
        DROP "deleted_at",
        DROP "is_active";
      DROP TABLE "catalog_suggestions";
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
        CONSTRAINT "pk_procedure_templates" PRIMARY KEY ("id"),
        CONSTRAINT "fk_procedure_templates_group_id"
          FOREIGN KEY ("group_id") REFERENCES "procedure_groups"("id") ON DELETE RESTRICT
      );
      ALTER TABLE "procedures" ADD "template_id" uuid, ADD "custom_name" text;
      UPDATE "procedures" SET "custom_name" = "name";
      ALTER TABLE "procedures"
        DROP CONSTRAINT "ck_procedures_deleted",
        DROP CONSTRAINT "ck_procedures_status",
        DROP "deleted_at",
        DROP "name",
        ALTER "status" DROP DEFAULT,
        ADD CONSTRAINT "ck_procedures_status" CHECK ("status" IN ('ACTIVE', 'PENDING', 'INACTIVE')),
        ADD CONSTRAINT "ck_procedures_name" CHECK ("template_id" IS NOT NULL OR "custom_name" IS NOT NULL),
        ADD CONSTRAINT "fk_procedures_template_id"
          FOREIGN KEY ("template_id") REFERENCES "procedure_templates"("id") ON DELETE RESTRICT;
    `);
  }
}
