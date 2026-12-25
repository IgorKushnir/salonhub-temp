import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Identity1767225601000 implements MigrationInterface {
  name = 'Identity1767225601000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" text,
        "phone" text,
        "name" text NOT NULL,
        "avatar" uuid,
        "locale" text NOT NULL DEFAULT 'en',
        "password_hash" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_users_phone" UNIQUE ("phone"),
        CONSTRAINT "ck_users_contact" CHECK ("email" IS NOT NULL OR "phone" IS NOT NULL),
        CONSTRAINT "ck_users_locale" CHECK ("locale" IN ('en', 'ua')),
        CONSTRAINT "pk_users" PRIMARY KEY ("id")
      );
      CREATE TABLE "auth_identities" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "provider" text NOT NULL,
        "provider_subject" text NOT NULL,
        "email" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_auth_identities_provider_provider_subject" UNIQUE ("provider", "provider_subject"),
        CONSTRAINT "ck_auth_identities_provider" CHECK ("provider" IN ('GOOGLE', 'APPLE')),
        CONSTRAINT "pk_auth_identities" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_auth_identities_user_id" ON "auth_identities" ("user_id");
      CREATE TABLE "otp_codes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "destination" text NOT NULL,
        "purpose" text NOT NULL,
        "code_hash" text NOT NULL,
        "expires_at" timestamptz NOT NULL,
        "attempts" integer NOT NULL DEFAULT 0,
        "consumed_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "ck_otp_codes_purpose" CHECK ("purpose" IN ('LOGIN', 'VERIFY_CONTACT')),
        CONSTRAINT "pk_otp_codes" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_otp_codes_destination_purpose" ON "otp_codes" ("destination", "purpose");
      CREATE TABLE "sessions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "refresh_token_hash" text NOT NULL,
        "device" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "expires_at" timestamptz NOT NULL,
        "revoked_at" timestamptz,
        CONSTRAINT "pk_sessions" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_sessions_user_id" ON "sessions" ("user_id");
      ALTER TABLE "auth_identities"
        ADD CONSTRAINT "fk_auth_identities_user_id"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;
      ALTER TABLE "sessions"
        ADD CONSTRAINT "fk_sessions_user_id"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;
      -- Case-insensitive uniqueness; TypeORM cannot describe expression indexes.
      CREATE UNIQUE INDEX "uq_users_email" ON "users" (lower("email"));
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "sessions";
      DROP TABLE "otp_codes";
      DROP TABLE "auth_identities";
      DROP TABLE "users";
    `);
  }
}
