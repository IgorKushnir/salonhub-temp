import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Procedures that wait for a suggested category or group. */
export class ProcedureSuggestions1798318800000 implements MigrationInterface {
  name = 'ProcedureSuggestions1798318800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "catalog_suggestions"
        ADD "nearest_category_id" uuid,
        ADD CONSTRAINT "ck_catalog_suggestions_nearest"
          CHECK ("nearest_category_id" IS NULL OR "kind" = 'CATEGORY'),
        ADD CONSTRAINT "fk_catalog_suggestions_nearest_category_id"
          FOREIGN KEY ("nearest_category_id") REFERENCES "categories"("id") ON DELETE RESTRICT;
      ALTER TABLE "procedures"
        ADD "suggestion_id" uuid,
        ADD CONSTRAINT "fk_procedures_suggestion_id"
          FOREIGN KEY ("suggestion_id") REFERENCES "catalog_suggestions"("id") ON DELETE SET NULL;
      CREATE INDEX "ix_procedures_suggestion_id" ON "procedures" ("suggestion_id");
    `);
  }

  /** Procedures stay in their groups; only the links are lost. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "procedures" DROP "suggestion_id";
      ALTER TABLE "catalog_suggestions" DROP "nearest_category_id";
    `);
  }
}
