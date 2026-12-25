import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Businesses1767225602000 implements MigrationInterface {
  name = 'Businesses1767225602000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "cities" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "slug" text NOT NULL,
        "name" jsonb NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        CONSTRAINT "uq_cities_slug" UNIQUE ("slug"),
        CONSTRAINT "pk_cities" PRIMARY KEY ("id")
      );
      CREATE TABLE "districts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "city_id" uuid NOT NULL,
        "slug" text NOT NULL,
        "name" jsonb NOT NULL,
        CONSTRAINT "uq_districts_id_city_id" UNIQUE ("id", "city_id"),
        CONSTRAINT "uq_districts_city_id_slug" UNIQUE ("city_id", "slug"),
        CONSTRAINT "pk_districts" PRIMARY KEY ("id")
      );
      CREATE TABLE "businesses" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "owner_id" uuid NOT NULL,
        "type" text NOT NULL,
        "name" text NOT NULL,
        "slug" text NOT NULL,
        "description" text,
        "category_id" uuid NOT NULL,
        "status" text NOT NULL DEFAULT 'DRAFT',
        "currency" text NOT NULL DEFAULT 'UAH',
        "timezone" text NOT NULL DEFAULT 'Europe/Kyiv',
        "phones" jsonb NOT NULL DEFAULT '[]',
        "social_links" jsonb NOT NULL DEFAULT '{}',
        "booking_min_lead_minutes" integer NOT NULL DEFAULT 60,
        "booking_max_horizon_days" integer NOT NULL DEFAULT 60,
        "rating_avg" numeric(2,1) NOT NULL DEFAULT 0,
        "reviews_count" integer NOT NULL DEFAULT 0,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_businesses_slug" UNIQUE ("slug"),
        CONSTRAINT "ck_businesses_rating" CHECK ("rating_avg" BETWEEN 0 AND 5 AND "reviews_count" >= 0),
        CONSTRAINT "ck_businesses_booking" CHECK ("booking_min_lead_minutes" >= 0 AND "booking_max_horizon_days" BETWEEN 1 AND 365),
        CONSTRAINT "ck_businesses_currency" CHECK ("currency" IN ('UAH')),
        CONSTRAINT "ck_businesses_status" CHECK ("status" IN ('DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'HIDDEN')),
        CONSTRAINT "ck_businesses_type" CHECK ("type" IN ('SALON', 'MASTER')),
        CONSTRAINT "pk_businesses" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_businesses_owner_id" ON "businesses" ("owner_id");
      CREATE INDEX "ix_businesses_category_id" ON "businesses" ("category_id");
      CREATE TABLE "business_locations" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "business_id" uuid NOT NULL,
        "address" text NOT NULL,
        "place_id" text,
        "city_id" uuid NOT NULL,
        "district_id" uuid,
        "geo" geography(Point,4326) NOT NULL,
        "directions_note" text,
        CONSTRAINT "uq_business_locations_business_id" UNIQUE ("business_id"),
        CONSTRAINT "pk_business_locations" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_business_locations_city_id" ON "business_locations" ("city_id");
      CREATE INDEX "ix_business_locations_geo" ON "business_locations" USING gist ("geo");
      CREATE TABLE "business_working_hours" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "business_id" uuid NOT NULL,
        "weekday" integer NOT NULL,
        "opens_at" time,
        "closes_at" time,
        "is_closed" boolean NOT NULL DEFAULT false,
        CONSTRAINT "uq_business_working_hours_business_id_weekday" UNIQUE ("business_id", "weekday"),
        CONSTRAINT "ck_business_working_hours_times" CHECK ("is_closed" OR ("opens_at" IS NOT NULL AND "closes_at" IS NOT NULL AND "opens_at" < "closes_at")),
        CONSTRAINT "ck_business_working_hours_weekday" CHECK ("weekday" BETWEEN 1 AND 7),
        CONSTRAINT "pk_business_working_hours" PRIMARY KEY ("id")
      );
      CREATE TABLE "media" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "owner_type" text NOT NULL,
        "owner_id" uuid NOT NULL,
        "kind" text NOT NULL,
        "storage_key" text NOT NULL,
        "variants" jsonb NOT NULL DEFAULT '[]',
        "sort" integer NOT NULL DEFAULT 0,
        CONSTRAINT "ck_media_owner_kind" CHECK (("kind" = 'AVATAR') = ("owner_type" <> 'BUSINESS')),
        CONSTRAINT "ck_media_kind" CHECK ("kind" IN ('LOGO', 'COVER', 'GALLERY', 'AVATAR')),
        CONSTRAINT "ck_media_owner_type" CHECK ("owner_type" IN ('BUSINESS', 'EMPLOYEE', 'USER')),
        CONSTRAINT "pk_media" PRIMARY KEY ("id")
      );
      CREATE UNIQUE INDEX "uq_media_singleton" ON "media" ("owner_type", "owner_id", "kind") WHERE "kind" <> 'GALLERY';
      CREATE INDEX "ix_media_owner_type_owner_id_sort" ON "media" ("owner_type", "owner_id", "sort");
      CREATE TABLE "moderation_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "business_id" uuid NOT NULL,
        "action" text NOT NULL,
        "admin_id" uuid NOT NULL,
        "reason" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "ck_moderation_events_reason" CHECK ("action" NOT IN ('REJECT', 'HIDE') OR "reason" IS NOT NULL),
        CONSTRAINT "ck_moderation_events_action" CHECK ("action" IN ('APPROVE', 'REJECT', 'HIDE', 'UNHIDE')),
        CONSTRAINT "pk_moderation_events" PRIMARY KEY ("id")
      );
      CREATE INDEX "ix_moderation_events_business_id_created_at" ON "moderation_events" ("business_id", "created_at");
      ALTER TABLE "users"
        ADD CONSTRAINT "fk_users_avatar"
        FOREIGN KEY ("avatar") REFERENCES "media"("id") ON DELETE SET NULL;
      ALTER TABLE "businesses"
        ADD CONSTRAINT "fk_businesses_owner_id"
        FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT;
      ALTER TABLE "districts"
        ADD CONSTRAINT "fk_districts_city_id"
        FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT;
      ALTER TABLE "business_locations"
        ADD CONSTRAINT "fk_business_locations_business_id"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;
      ALTER TABLE "business_locations"
        ADD CONSTRAINT "fk_business_locations_city_id"
        FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT;
      ALTER TABLE "business_locations"
        ADD CONSTRAINT "fk_business_locations_district_id_city_id"
        FOREIGN KEY ("district_id", "city_id") REFERENCES "districts"("id","city_id") ON DELETE RESTRICT;
      ALTER TABLE "business_working_hours"
        ADD CONSTRAINT "fk_business_working_hours_business_id"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;
      ALTER TABLE "moderation_events"
        ADD CONSTRAINT "fk_moderation_events_business_id"
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE RESTRICT;
      ALTER TABLE "moderation_events"
        ADD CONSTRAINT "fk_moderation_events_admin_id"
        FOREIGN KEY ("admin_id") REFERENCES "users"("id") ON DELETE RESTRICT;
      -- The moderation log is insert-only.
      CREATE FUNCTION refuse_moderation_event_change() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'moderation events cannot be changed or deleted';
      END $$;
      CREATE TRIGGER "tr_moderation_events_immutable"
        BEFORE UPDATE OR DELETE ON "moderation_events"
        FOR EACH ROW EXECUTE FUNCTION refuse_moderation_event_change();
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users" DROP CONSTRAINT "fk_users_avatar";
      DROP TABLE "moderation_events";
      DROP TABLE "media";
      DROP TABLE "business_working_hours";
      DROP TABLE "business_locations";
      DROP TABLE "businesses";
      DROP TABLE "districts";
      DROP TABLE "cities";
      DROP FUNCTION refuse_moderation_event_change();
    `);
  }
}
