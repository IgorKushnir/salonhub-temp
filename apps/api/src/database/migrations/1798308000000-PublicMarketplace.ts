import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * First publication, changes of a hidden business, old web addresses, images of procedures, and the
 * search text of every business, which only triggers write.
 */
export class PublicMarketplace1798308000000 implements MigrationInterface {
  name = 'PublicMarketplace1798308000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "businesses"
        ADD "published_at" timestamptz,
        ADD "has_unapproved_changes" boolean NOT NULL DEFAULT false;
      UPDATE "businesses" SET "published_at" = coalesce(
        (SELECT min("event"."created_at") FROM "moderation_events" AS "event"
         WHERE "event"."business_id" = "businesses"."id" AND "event"."action" = 'APPROVE'),
        CASE WHEN "status" IN ('PUBLISHED', 'HIDDEN') THEN "created_at" END
      );
      CREATE INDEX "ix_businesses_published"
        ON "businesses" ("published_at", "id") WHERE "status" = 'PUBLISHED';

      CREATE TABLE "business_slug_redirects" (
        "slug" text NOT NULL,
        "business_id" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_business_slug_redirects" PRIMARY KEY ("slug"),
        CONSTRAINT "fk_business_slug_redirects_business_id"
          FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE
      );
      CREATE INDEX "ix_business_slug_redirects_business_id"
        ON "business_slug_redirects" ("business_id");

      ALTER TABLE "media"
        DROP CONSTRAINT "ck_media_owner_type",
        DROP CONSTRAINT "ck_media_owner_kind",
        ADD CONSTRAINT "ck_media_owner_type"
          CHECK ("owner_type" IN ('BUSINESS', 'EMPLOYEE', 'USER', 'PROCEDURE')),
        ADD CONSTRAINT "ck_media_owner_kind" CHECK (
          CASE "kind" WHEN 'AVATAR' THEN "owner_type" IN ('EMPLOYEE', 'USER')
            WHEN 'GALLERY' THEN "owner_type" IN ('BUSINESS', 'PROCEDURE')
            ELSE "owner_type" = 'BUSINESS' END
        ),
        ADD CONSTRAINT "ck_media_procedure_sort"
          CHECK ("owner_type" <> 'PROCEDURE' OR "sort" BETWEEN 0 AND 2),
        ADD CONSTRAINT "media_procedure_place"
          EXCLUDE USING gist ("owner_id" WITH =, "sort" WITH =) WHERE ("owner_type" = 'PROCEDURE')
          DEFERRABLE INITIALLY IMMEDIATE;
    `);
    await queryRunner.query(`
      -- The same rules as searchWords() in packages/shared. The ICU collation makes letter case and
      -- classes of letters independent of the settings of the server.
      CREATE FUNCTION "search_words"("value" text) RETURNS text
        LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
          SELECT btrim(regexp_replace(
            translate(lower(normalize("value", NFC) COLLATE "und-x-icu"), '''’‘ʼ\`´', ''),
            '[^[:alnum:]]+', ' ', 'g'
          ))
        $$;

      -- The words of the business name, its active procedures, their groups and categories, and the
      -- main category. No parser is involved: a word is what search_words() says.
      CREATE FUNCTION "business_words"("target" uuid) RETURNS tsvector LANGUAGE sql STABLE AS $$
        SELECT array_to_tsvector(array_remove(
          string_to_array(coalesce(string_agg("search_words"("part"."value"), ' '), ''), ' '), ''
        ))
        FROM (
          SELECT "name" AS "value" FROM "businesses" WHERE "id" = "target"
          UNION ALL
          SELECT "translation"."value" FROM "businesses" AS "business"
          JOIN "categories" AS "category" ON "category"."id" = "business"."category_id"
          CROSS JOIN LATERAL jsonb_each_text("category"."name") AS "translation"
          WHERE "business"."id" = "target"
          UNION ALL
          SELECT "name" FROM "procedures" WHERE "business_id" = "target" AND "status" = 'ACTIVE'
          UNION ALL
          SELECT "translation"."value" FROM "procedures" AS "procedure"
          JOIN "procedure_groups" AS "group" ON "group"."id" = "procedure"."group_id"
          JOIN "categories" AS "category" ON "category"."id" = "group"."category_id"
          CROSS JOIN LATERAL (
            SELECT "value" FROM jsonb_each_text("group"."name")
            UNION ALL SELECT "value" FROM jsonb_each_text("category"."name")
          ) AS "translation"
          WHERE "procedure"."business_id" = "target" AND "procedure"."status" = 'ACTIVE'
        ) AS "part"
      $$;

      CREATE TABLE "business_search" (
        "business_id" uuid NOT NULL,
        "words" tsvector NOT NULL,
        CONSTRAINT "pk_business_search" PRIMARY KEY ("business_id"),
        CONSTRAINT "fk_business_search_business_id"
          FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE
      );
      INSERT INTO "business_search" SELECT "id", "business_words"("id") FROM "businesses";
      CREATE INDEX "ix_business_search_words" ON "business_search" USING gin ("words");

      CREATE FUNCTION "refresh_business_search"("target" uuid) RETURNS void
        LANGUAGE plpgsql AS $$
        BEGIN
          -- First the lock, then the names in a later statement: it sees what a transaction that
          -- held the lock has changed. Otherwise two procedures saved together could lose one name.
          PERFORM 1 FROM "business_search" WHERE "business_id" = "target" FOR UPDATE;
          UPDATE "business_search" SET "words" = "business_words"("target")
            WHERE "business_id" = "target";
        END $$;

      CREATE FUNCTION "tg_business_search_business"() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF TG_OP = 'INSERT' THEN
            INSERT INTO "business_search" VALUES (NEW."id", "business_words"(NEW."id"));
          ELSE
            PERFORM "refresh_business_search"(NEW."id");
          END IF;
          RETURN NULL;
        END $$;
      CREATE TRIGGER "tr_businesses_search_insert" AFTER INSERT ON "businesses"
        FOR EACH ROW EXECUTE FUNCTION "tg_business_search_business"();
      CREATE TRIGGER "tr_businesses_search_update" AFTER UPDATE ON "businesses" FOR EACH ROW
        WHEN ((OLD."name", OLD."category_id") IS DISTINCT FROM (NEW."name", NEW."category_id"))
        EXECUTE FUNCTION "tg_business_search_business"();

      CREATE FUNCTION "tg_business_search_procedure"() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF TG_OP <> 'INSERT' THEN
            PERFORM "refresh_business_search"(OLD."business_id");
          END IF;
          IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW."business_id" <> OLD."business_id") THEN
            PERFORM "refresh_business_search"(NEW."business_id");
          END IF;
          RETURN NULL;
        END $$;
      CREATE TRIGGER "tr_procedures_search" AFTER INSERT OR DELETE ON "procedures"
        FOR EACH ROW EXECUTE FUNCTION "tg_business_search_procedure"();
      CREATE TRIGGER "tr_procedures_search_update" AFTER UPDATE ON "procedures" FOR EACH ROW
        WHEN ((OLD."name", OLD."status", OLD."group_id", OLD."business_id")
          IS DISTINCT FROM (NEW."name", NEW."status", NEW."group_id", NEW."business_id"))
        EXECUTE FUNCTION "tg_business_search_procedure"();

      -- In the order of the ids, so that two such changes cannot wait for each other.
      CREATE FUNCTION "tg_business_search_group"() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE "target" uuid;
        BEGIN
          FOR "target" IN
            SELECT DISTINCT "business_id" FROM "procedures"
            WHERE "group_id" = NEW."id" AND "status" = 'ACTIVE' ORDER BY "business_id"
          LOOP
            PERFORM "refresh_business_search"("target");
          END LOOP;
          RETURN NULL;
        END $$;
      CREATE TRIGGER "tr_procedure_groups_search" AFTER UPDATE ON "procedure_groups" FOR EACH ROW
        WHEN ((OLD."name", OLD."category_id") IS DISTINCT FROM (NEW."name", NEW."category_id"))
        EXECUTE FUNCTION "tg_business_search_group"();

      CREATE FUNCTION "tg_business_search_category"() RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE "target" uuid;
        BEGIN
          FOR "target" IN
            SELECT "id" AS "business_id" FROM "businesses" WHERE "category_id" = NEW."id"
            UNION
            SELECT "procedure"."business_id" FROM "procedures" AS "procedure"
            JOIN "procedure_groups" AS "group" ON "group"."id" = "procedure"."group_id"
            WHERE "group"."category_id" = NEW."id" AND "procedure"."status" = 'ACTIVE'
            ORDER BY "business_id"
          LOOP
            PERFORM "refresh_business_search"("target");
          END LOOP;
          RETURN NULL;
        END $$;
      CREATE TRIGGER "tr_categories_search" AFTER UPDATE ON "categories" FOR EACH ROW
        WHEN (OLD."name" IS DISTINCT FROM NEW."name")
        EXECUTE FUNCTION "tg_business_search_category"();
    `);
  }

  /** Old addresses stop working, and images of procedures and first publications are lost. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TRIGGER "tr_categories_search" ON "categories";
      DROP TRIGGER "tr_procedure_groups_search" ON "procedure_groups";
      DROP TRIGGER "tr_procedures_search_update" ON "procedures";
      DROP TRIGGER "tr_procedures_search" ON "procedures";
      DROP TRIGGER "tr_businesses_search_update" ON "businesses";
      DROP TRIGGER "tr_businesses_search_insert" ON "businesses";
      DROP FUNCTION "tg_business_search_category"();
      DROP FUNCTION "tg_business_search_group"();
      DROP FUNCTION "tg_business_search_procedure"();
      DROP FUNCTION "tg_business_search_business"();
      DROP FUNCTION "refresh_business_search"(uuid);
      DROP TABLE "business_search";
      DROP FUNCTION "business_words"(uuid);
      DROP FUNCTION "search_words"(text);

      -- The old checks do not allow them.
      DELETE FROM "media" WHERE "owner_type" = 'PROCEDURE';
      ALTER TABLE "media"
        DROP CONSTRAINT "media_procedure_place",
        DROP CONSTRAINT "ck_media_procedure_sort",
        DROP CONSTRAINT "ck_media_owner_kind",
        DROP CONSTRAINT "ck_media_owner_type",
        ADD CONSTRAINT "ck_media_owner_type" CHECK ("owner_type" IN ('BUSINESS', 'EMPLOYEE', 'USER')),
        ADD CONSTRAINT "ck_media_owner_kind"
          CHECK (("kind" = 'AVATAR') = ("owner_type" <> 'BUSINESS'));

      DROP TABLE "business_slug_redirects";
      DROP INDEX "ix_businesses_published";
      ALTER TABLE "businesses" DROP "has_unapproved_changes", DROP "published_at";
    `);
  }
}
