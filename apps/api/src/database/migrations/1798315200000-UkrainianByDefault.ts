import type { MigrationInterface, QueryRunner } from 'typeorm';

/** New users get Ukrainian unless they choose a language. Existing users keep theirs. */
export class UkrainianByDefault1798315200000 implements MigrationInterface {
  name = 'UkrainianByDefault1798315200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ALTER "locale" SET DEFAULT 'ua'`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ALTER "locale" SET DEFAULT 'en'`);
  }
}
