import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Reviews1767225607000 implements MigrationInterface {
  name = 'Reviews1767225607000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "reviews" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "appointment_id" uuid NOT NULL,
        "business_id" uuid NOT NULL,
        "employee_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "rating" integer NOT NULL,
        "text" text,
        "reply_text" text,
        "replied_at" timestamptz,
        "status" text NOT NULL DEFAULT 'PUBLISHED',
        "moderation_reason" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_reviews_appointment_id" UNIQUE ("appointment_id"),
        CONSTRAINT "ck_reviews_reason" CHECK ("status" <> 'HIDDEN' OR "moderation_reason" IS NOT NULL),
        CONSTRAINT "ck_reviews_reply" CHECK (("reply_text" IS NULL) = ("replied_at" IS NULL)),
        CONSTRAINT "ck_reviews_rating" CHECK ("rating" BETWEEN 1 AND 5),
        CONSTRAINT "ck_reviews_status" CHECK ("status" IN ('PUBLISHED', 'HIDDEN')),
        CONSTRAINT "pk_reviews" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_reviews_employee_id" ON "reviews" ("employee_id");
      CREATE INDEX "ix_reviews_business_id_created_at" ON "reviews" ("business_id", "created_at");
      CREATE TABLE "favorites" (
        "user_id" uuid NOT NULL,
        "business_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_favorites" PRIMARY KEY ("user_id", "business_id")
      );
      CREATE INDEX "ix_favorites_business_id" ON "favorites" ("business_id");
      ALTER TABLE "favorites"
        ADD CONSTRAINT "fk_favorites_user_id"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;
      ALTER TABLE "favorites"
        ADD CONSTRAINT "fk_favorites_business_id"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;
      ALTER TABLE "reviews"
        ADD CONSTRAINT "fk_reviews_appointment_id"
        FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT;
      ALTER TABLE "reviews"
        ADD CONSTRAINT "fk_reviews_business_id"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE RESTRICT;
      ALTER TABLE "reviews"
        ADD CONSTRAINT "fk_reviews_employee_id"
        FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT;
      ALTER TABLE "reviews"
        ADD CONSTRAINT "fk_reviews_user_id"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "favorites";
      DROP TABLE "reviews";
    `);
  }
}
