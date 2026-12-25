import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Appointments1767225605000 implements MigrationInterface {
  name = 'Appointments1767225605000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "clients" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "business_id" uuid NOT NULL,
        "user_id" uuid,
        "name" text NOT NULL,
        "phone" text,
        "email" text,
        "notes" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_clients" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_clients_user_id" ON "clients" ("user_id");
      CREATE UNIQUE INDEX "uq_clients_user" ON "clients" ("business_id", "user_id") WHERE "user_id" IS NOT NULL;
      CREATE UNIQUE INDEX "uq_clients_phone" ON "clients" ("business_id", "phone") WHERE "phone" IS NOT NULL;
      CREATE TABLE "appointments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "business_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "client_id" uuid NOT NULL,
        "procedure_id" uuid NOT NULL,
        "starts_at" timestamptz NOT NULL,
        "ends_at" timestamptz NOT NULL,
        "buffer_end_at" timestamptz NOT NULL,
        "price" integer NOT NULL,
        "currency" text NOT NULL,
        "duration_min" integer NOT NULL,
        "buffer_after_min" integer NOT NULL,
        "status" text NOT NULL DEFAULT 'SCHEDULED',
        "source" text NOT NULL,
        "comment" text,
        "created_by" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "ck_appointments_snapshot" CHECK ("price" >= 0 AND "duration_min" > 0 AND "buffer_after_min" >= 0),
        CONSTRAINT "ck_appointments_times" CHECK ("starts_at" < "ends_at" AND "ends_at" <= "buffer_end_at"),
        CONSTRAINT "ck_appointments_currency" CHECK ("currency" IN ('UAH')),
        CONSTRAINT "ck_appointments_source" CHECK ("source" IN ('ONLINE', 'MANUAL')),
        CONSTRAINT "ck_appointments_status" CHECK ("status" IN ('SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW')),
        CONSTRAINT "appointments_no_overlap" EXCLUDE USING gist ("employee_id" WITH =, tstzrange("starts_at", "buffer_end_at", '[)') WITH &&) WHERE ("status" <> 'CANCELLED'),
        CONSTRAINT "pk_appointments" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_appointments_client_id" ON "appointments" ("client_id");
      CREATE INDEX "ix_appointments_procedure_id" ON "appointments" ("procedure_id");
      CREATE INDEX "ix_appointments_business_id_starts_at" ON "appointments" ("business_id", "starts_at");
      ALTER TABLE "clients"
        ADD CONSTRAINT "fk_clients_business_id"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;
      ALTER TABLE "clients"
        ADD CONSTRAINT "fk_clients_user_id"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL;
      ALTER TABLE "appointments"
        ADD CONSTRAINT "fk_appointments_business_id"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE RESTRICT;
      ALTER TABLE "appointments"
        ADD CONSTRAINT "fk_appointments_employee_id"
        FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT;
      ALTER TABLE "appointments"
        ADD CONSTRAINT "fk_appointments_client_id"
        FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT;
      ALTER TABLE "appointments"
        ADD CONSTRAINT "fk_appointments_procedure_id"
        FOREIGN KEY ("procedure_id") REFERENCES "procedures"("id") ON DELETE RESTRICT;
      ALTER TABLE "appointments"
        ADD CONSTRAINT "fk_appointments_created_by"
        FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT;
      -- Case-insensitive uniqueness; TypeORM cannot describe expression indexes.
      CREATE UNIQUE INDEX "uq_clients_email" ON "clients" ("business_id", lower("email"));
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "appointments";
      DROP TABLE "clients";
    `);
  }
}
