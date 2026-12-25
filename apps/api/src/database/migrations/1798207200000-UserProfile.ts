import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Splits `name` into first and last name and adds the profile, verification and deletion columns. */
export class UserProfile1798207200000 implements MigrationInterface {
  name = 'UserProfile1798207200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD "first_name" text,
        ADD "last_name" text,
        ADD "birthday" date,
        ADD "news_subscribed" boolean NOT NULL DEFAULT false,
        ADD "email_verified_at" timestamptz,
        ADD "deleted_at" timestamptz;
      UPDATE "users" SET
        "first_name" = split_part(btrim("name"), ' ', 1),
        "last_name" = NULLIF(btrim(substr(btrim("name"), strpos(btrim("name") || ' ', ' '))), '');
      ALTER TABLE "users"
        ALTER "first_name" SET NOT NULL,
        DROP "name",
        DROP CONSTRAINT "ck_users_contact",
        ADD CONSTRAINT "ck_users_contact"
          CHECK ("email" IS NOT NULL OR "phone" IS NOT NULL OR "deleted_at" IS NOT NULL);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users" ADD "name" text;
      UPDATE "users" SET
        "name" = concat_ws(' ', "first_name", "last_name"),
        -- Deleted accounts have no contact, which the old check requires.
        "email" = CASE
          WHEN "email" IS NULL AND "phone" IS NULL THEN 'deleted-' || "id" || '@invalid'
          ELSE "email"
        END;
      ALTER TABLE "users"
        ALTER "name" SET NOT NULL,
        DROP CONSTRAINT "ck_users_contact",
        DROP "first_name",
        DROP "last_name",
        DROP "birthday",
        DROP "news_subscribed",
        DROP "email_verified_at",
        DROP "deleted_at",
        ADD CONSTRAINT "ck_users_contact" CHECK ("email" IS NOT NULL OR "phone" IS NOT NULL);
    `);
  }
}
