import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Notifications1767225606000 implements MigrationInterface {
  name = 'Notifications1767225606000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "reminder_settings" (
        "business_id" uuid NOT NULL,
        "offsets" integer[] NOT NULL DEFAULT '{}',
        "channels" text[] NOT NULL DEFAULT '{}',
        "copy_to_roles" text[] NOT NULL DEFAULT '{}',
        CONSTRAINT "pk_reminder_settings" PRIMARY KEY ("business_id")
      );
      CREATE TABLE "notifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "appointment_id" uuid,
        "recipient_user_id" uuid,
        "recipient_contact" text,
        "locale" text NOT NULL,
        "channel" text NOT NULL,
        "template" text NOT NULL,
        "payload" jsonb NOT NULL,
        "status" text NOT NULL DEFAULT 'PENDING',
        "planned_at" timestamptz NOT NULL,
        "sent_at" timestamptz,
        "attempts" integer NOT NULL DEFAULT 0,
        "error" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "ck_notifications_recipient" CHECK ("recipient_user_id" IS NOT NULL OR "recipient_contact" IS NOT NULL),
        CONSTRAINT "ck_notifications_status" CHECK ("status" IN ('PENDING', 'SENT', 'FAILED', 'CANCELLED')),
        CONSTRAINT "ck_notifications_template" CHECK ("template" IN ('appointment_reminder', 'staff_appointment_created', 'staff_appointment_cancelled')),
        CONSTRAINT "ck_notifications_channel" CHECK ("channel" IN ('PUSH', 'SMS', 'EMAIL')),
        CONSTRAINT "ck_notifications_locale" CHECK ("locale" IN ('en', 'ua')),
        CONSTRAINT "pk_notifications" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_notifications_appointment_id" ON "notifications" ("appointment_id");
      CREATE INDEX "ix_notifications_due" ON "notifications" ("planned_at") WHERE "status" = 'PENDING';
      ALTER TABLE "notifications"
        ADD CONSTRAINT "fk_notifications_appointment_id"
        FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE CASCADE;
      ALTER TABLE "notifications"
        ADD CONSTRAINT "fk_notifications_recipient_user_id"
        FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE CASCADE;
      ALTER TABLE "reminder_settings"
        ADD CONSTRAINT "fk_reminder_settings_business_id"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE "notifications";
      DROP TABLE "reminder_settings";
    `);
  }
}
