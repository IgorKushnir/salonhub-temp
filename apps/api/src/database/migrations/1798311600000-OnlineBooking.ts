import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Visits booked by guests, who have no account, and the codes that confirm their phones. */
export class OnlineBooking1798311600000 implements MigrationInterface {
  name = 'OnlineBooking1798311600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "appointments"
        ALTER "created_by" DROP NOT NULL,
        ADD CONSTRAINT "ck_appointments_creator"
          CHECK ("created_by" IS NOT NULL OR "source" = 'ONLINE');
      ALTER TABLE "otp_codes"
        DROP CONSTRAINT "ck_otp_codes_purpose",
        ADD CONSTRAINT "ck_otp_codes_purpose"
          CHECK ("purpose" IN ('LOGIN', 'VERIFY_CONTACT', 'BOOKING'));
    `);
  }

  /** The owner of the business becomes the creator of the visits of guests. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "otp_codes" WHERE "purpose" = 'BOOKING';
      ALTER TABLE "otp_codes"
        DROP CONSTRAINT "ck_otp_codes_purpose",
        ADD CONSTRAINT "ck_otp_codes_purpose" CHECK ("purpose" IN ('LOGIN', 'VERIFY_CONTACT'));
      UPDATE "appointments" SET "created_by" = "businesses"."owner_id"
        FROM "businesses"
        WHERE "businesses"."id" = "appointments"."business_id"
          AND "appointments"."created_by" IS NULL;
      ALTER TABLE "appointments"
        DROP CONSTRAINT "ck_appointments_creator",
        ALTER "created_by" SET NOT NULL;
    `);
  }
}
