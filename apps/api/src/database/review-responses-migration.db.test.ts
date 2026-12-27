import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connect, recreateMigratedDatabase, testDatabaseUrl } from '../test/database';
import { factories } from '../test/factories';
import { Review } from './entities';
import { ReviewResponses1798326000000 } from './migrations';

// A database of its own: reverting changes the tables under every other test.
const url = testDatabaseUrl('_test_revert_replies');
let db: DataSource;
const make = factories(() => db);
beforeAll(async () => {
  await recreateMigratedDatabase(url);
  db = await connect(url);
});
afterAll(() => db?.destroy());

describe('ReviewResponses1798326000000', () => {
  it('does not bring deleted replies back when it is reverted', async () => {
    const salon = await make.salon();
    const review = async (hour: string, reply_deleted_at: Date | null) => {
      const visit = await make.appointment(salon, `2026-03-02T${hour}:00:00Z`);
      await db.manager.insert(Review, {
        appointment_id: visit.id,
        business_id: salon.business.id,
        employee_id: salon.employee.id,
        user_id: salon.user.id,
        rating: 5,
        reply_text: 'Thanks',
        replied_at: new Date(),
        reply_deleted_at,
      });
    };
    await review('08', new Date());
    await review('10', null);

    const queryRunner = db.createQueryRunner();
    await new ReviewResponses1798326000000().down(queryRunner);
    const replies = await queryRunner.query(
      `SELECT "reply_text", "replied_at" IS NULL AS "none" FROM "reviews" ORDER BY "reply_text"`,
    );
    await queryRunner.release();
    expect(replies).toEqual([
      { reply_text: 'Thanks', none: false },
      { reply_text: null, none: true },
    ]);
  });
});
