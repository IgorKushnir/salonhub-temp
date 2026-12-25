import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Staff1767225604000 implements MigrationInterface {
  name = 'Staff1767225604000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "employees" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "business_id" uuid NOT NULL,
        "user_id" uuid,
        "first_name" text NOT NULL,
        "last_name" text NOT NULL,
        "position" text,
        "role" text NOT NULL,
        "phone" text,
        "email" text,
        "start_date" date,
        "bookable" boolean NOT NULL DEFAULT true,
        CONSTRAINT "ck_employees_role" CHECK ("role" IN ('OWNER', 'MANAGER', 'EMPLOYEE')),
        CONSTRAINT "pk_employees" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_employees_business_id" ON "employees" ("business_id");
      CREATE INDEX "ix_employees_user_id" ON "employees" ("user_id");
      CREATE UNIQUE INDEX "uq_employees_owner" ON "employees" ("business_id") WHERE "role" = 'OWNER';
      CREATE TABLE "employee_invites" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "employee_id" uuid NOT NULL,
        "email" text NOT NULL,
        "token_hash" text NOT NULL,
        "status" text NOT NULL DEFAULT 'PENDING',
        "expires_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_employee_invites_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "ck_employee_invites_status" CHECK ("status" IN ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED')),
        CONSTRAINT "pk_employee_invites" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_employee_invites_employee_id" ON "employee_invites" ("employee_id");
      CREATE TABLE "employee_procedures" (
        "employee_id" uuid NOT NULL,
        "procedure_id" uuid NOT NULL,
        "price" integer,
        "duration_min" integer,
        CONSTRAINT "ck_employee_procedures_overrides" CHECK ("price" > 0 AND "duration_min" > 0),
        CONSTRAINT "pk_employee_procedures" PRIMARY KEY ("employee_id", "procedure_id")
      );
      CREATE INDEX "ix_employee_procedures_procedure_id" ON "employee_procedures" ("procedure_id");
      CREATE TABLE "employee_shifts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "employee_id" uuid NOT NULL,
        "date" date NOT NULL,
        "start" time NOT NULL,
        "end" time NOT NULL,
        "is_manual" boolean NOT NULL DEFAULT true,
        CONSTRAINT "ck_employee_shifts_times" CHECK ("start" < "end"),
        CONSTRAINT "employee_shifts_no_overlap" EXCLUDE USING gist ("employee_id" WITH =, tsrange("date" + "start", "date" + "end") WITH &&),
        CONSTRAINT "pk_employee_shifts" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_employee_shifts_employee_id_date" ON "employee_shifts" ("employee_id", "date");
      CREATE TABLE "employee_shift_templates" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "employee_id" uuid NOT NULL,
        "weekday" integer NOT NULL,
        "start" time NOT NULL,
        "end" time NOT NULL,
        CONSTRAINT "ck_employee_shift_templates_times" CHECK ("start" < "end"),
        CONSTRAINT "ck_employee_shift_templates_weekday" CHECK ("weekday" BETWEEN 1 AND 7),
        CONSTRAINT "pk_employee_shift_templates" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_employee_shift_templates_employee_id_weekday" ON "employee_shift_templates" ("employee_id", "weekday");
      CREATE TABLE "time_off" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "employee_id" uuid NOT NULL,
        "starts_at" timestamptz NOT NULL,
        "ends_at" timestamptz NOT NULL,
        "type" text NOT NULL,
        "note" text,
        CONSTRAINT "ck_time_off_times" CHECK ("starts_at" < "ends_at"),
        CONSTRAINT "ck_time_off_type" CHECK ("type" IN ('VACATION', 'SICK', 'OTHER')),
        CONSTRAINT "pk_time_off" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_time_off_employee_id_starts_at" ON "time_off" ("employee_id", "starts_at");
      ALTER TABLE "employees"
        ADD CONSTRAINT "fk_employees_business_id"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;
      ALTER TABLE "employees"
        ADD CONSTRAINT "fk_employees_user_id"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL;
      ALTER TABLE "employee_invites"
        ADD CONSTRAINT "fk_employee_invites_employee_id"
        FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE;
      ALTER TABLE "employee_procedures"
        ADD CONSTRAINT "fk_employee_procedures_employee_id"
        FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE;
      ALTER TABLE "employee_procedures"
        ADD CONSTRAINT "fk_employee_procedures_procedure_id"
        FOREIGN KEY ("procedure_id") REFERENCES "procedures"("id") ON DELETE CASCADE;
      ALTER TABLE "employee_shift_templates"
        ADD CONSTRAINT "fk_employee_shift_templates_employee_id"
        FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE;
      ALTER TABLE "employee_shifts"
        ADD CONSTRAINT "fk_employee_shifts_employee_id"
        FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE;
      ALTER TABLE "time_off"
        ADD CONSTRAINT "fk_time_off_employee_id"
        FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE CASCADE;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "time_off";
      DROP TABLE "employee_shift_templates";
      DROP TABLE "employee_shifts";
      DROP TABLE "employee_procedures";
      DROP TABLE "employee_invites";
      DROP TABLE "employees";
    `);
  }
}
