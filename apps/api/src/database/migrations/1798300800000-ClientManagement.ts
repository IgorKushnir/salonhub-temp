import type { MigrationInterface, QueryRunner } from 'typeorm';

/** First and last names of clients, and a mark for the ones that were deleted but have visits. */
export class ClientManagement1798300800000 implements MigrationInterface {
  name = 'ClientManagement1798300800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "clients"
        ADD "first_name" text,
        ADD "last_name" text,
        ADD "deleted_at" timestamptz;
      -- Clients that were anonymized before this column existed.
      UPDATE "clients" SET "first_name" = "name", "deleted_at" = now()
        WHERE "name" = 'Deleted client'
          AND "phone" IS NULL AND "email" IS NULL AND "notes" IS NULL AND "user_id" IS NULL;
      UPDATE "clients" SET
        "first_name" = left(split_part(btrim("name"), ' ', 1), 80),
        "last_name" = NULLIF(
          btrim(left(btrim(substr(btrim("name"), strpos(btrim("name") || ' ', ' '))), 80)), ''
        )
        WHERE "deleted_at" IS NULL;
      ALTER TABLE "clients"
        ALTER "first_name" SET NOT NULL,
        DROP "name",
        ADD CONSTRAINT "ck_clients_deleted" CHECK ("deleted_at" IS NULL OR
          ("phone" IS NULL AND "email" IS NULL AND "notes" IS NULL AND "user_id" IS NULL));
    `);
  }

  /** A name had up to 120 characters. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "clients" ADD "name" text;
      UPDATE "clients" SET "name" = btrim(left(concat_ws(' ', "first_name", "last_name"), 120));
      ALTER TABLE "clients"
        ALTER "name" SET NOT NULL,
        DROP CONSTRAINT "ck_clients_deleted",
        DROP "deleted_at",
        DROP "last_name",
        DROP "first_name";
    `);
  }
}
