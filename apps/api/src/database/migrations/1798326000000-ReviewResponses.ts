import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Replies that can be deleted, and the list of the visits a person booked. */
export class ReviewResponses1798326000000 implements MigrationInterface {
  name = 'ReviewResponses1798326000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "reviews" ADD "reply_deleted_at" timestamptz;`);
    await queryRunner.query(`
      CREATE INDEX "ix_appointments_booker" ON "appointments" ("created_by", "starts_at")
      WHERE "source" = 'ONLINE';
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "ix_appointments_booker";`);
    // Without the column a deleted reply would be public again, so it goes for good.
    await queryRunner.query(`
      UPDATE "reviews" SET "reply_text" = NULL, "replied_at" = NULL
      WHERE "reply_deleted_at" IS NOT NULL;
    `);
    await queryRunner.query(`ALTER TABLE "reviews" DROP COLUMN "reply_deleted_at";`);
  }
}
