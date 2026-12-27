import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Admins and their invites, the time a business began to wait, and who answered a suggestion. */
export class AdminPanel1798304400000 implements MigrationInterface {
  name = 'AdminPanel1798304400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD "is_admin" boolean NOT NULL DEFAULT false,
        ADD CONSTRAINT "ck_users_admin_deleted" CHECK ("deleted_at" IS NULL OR NOT "is_admin");

      ALTER TABLE "businesses" ADD "submitted_at" timestamptz;
      -- The real time is not known; the last change is the closest one.
      UPDATE "businesses" SET "submitted_at" = "updated_at" WHERE "status" <> 'DRAFT';
      ALTER TABLE "businesses" ADD CONSTRAINT "ck_businesses_submitted"
        CHECK ("status" <> 'PENDING_REVIEW' OR "submitted_at" IS NOT NULL);
      CREATE INDEX "ix_businesses_pending_review"
        ON "businesses" ("submitted_at", "id") WHERE "status" = 'PENDING_REVIEW';

      CREATE TABLE "admin_invites" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" text NOT NULL,
        "token_hash" text NOT NULL,
        "status" text NOT NULL DEFAULT 'PENDING',
        "expires_at" timestamptz NOT NULL,
        "created_by" uuid,
        "accepted_by" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_admin_invites_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "ck_admin_invites_status"
          CHECK ("status" IN ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED')),
        CONSTRAINT "pk_admin_invites" PRIMARY KEY ("id"),
        CONSTRAINT "fk_admin_invites_created_by"
          FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "fk_admin_invites_accepted_by"
          FOREIGN KEY ("accepted_by") REFERENCES "users"("id") ON DELETE SET NULL
      );
      -- Case-insensitive uniqueness; TypeORM cannot describe expression indexes.
      CREATE UNIQUE INDEX "uq_admin_invites_pending"
        ON "admin_invites" (lower("email")) WHERE "status" = 'PENDING';

      ALTER TABLE "catalog_suggestions"
        ADD "decided_by" uuid,
        ADD CONSTRAINT "fk_catalog_suggestions_decided_by"
          FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE SET NULL;
    `);
  }

  /** All admins lose the right; statuses of businesses stay valid. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "catalog_suggestions" DROP "decided_by";
      DROP TABLE "admin_invites";
      DROP INDEX "ix_businesses_pending_review";
      ALTER TABLE "businesses" DROP CONSTRAINT "ck_businesses_submitted", DROP "submitted_at";
      ALTER TABLE "users" DROP CONSTRAINT "ck_users_admin_deleted", DROP "is_admin";
    `);
  }
}
