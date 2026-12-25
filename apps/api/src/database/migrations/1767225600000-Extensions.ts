import type { MigrationInterface, QueryRunner } from 'typeorm';

/** `down` keeps PostGIS: the database image installs it, so it may predate this migration. */
export class Extensions1767225600000 implements MigrationInterface {
  name = 'Extensions1767225600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE EXTENSION IF NOT EXISTS postgis;
      CREATE EXTENSION IF NOT EXISTS btree_gist;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP EXTENSION IF EXISTS btree_gist;
    `);
  }
}
