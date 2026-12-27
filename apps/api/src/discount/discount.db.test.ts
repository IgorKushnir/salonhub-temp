import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { Discount } from '../database/entities';
import { connect, expectSqlState } from '../test/database';
import { factories } from '../test/factories';

let db: DataSource;
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db?.destroy());

describe('discounts table', () => {
  const make = factories(() => db);

  const row = async (values: Partial<Discount> = {}): Promise<Partial<Discount>> => {
    const business = await make.business();
    return {
      business_id: business.id,
      name: 'New clients',
      type: 'PERCENT',
      size: 20,
      currency: null,
      position: 0,
      ...values,
    };
  };

  it('stores a valid percent and a valid fixed amount', async () => {
    await db.manager.insert(Discount, await row());
    await db.manager.insert(Discount, await row({ type: 'FIXED_AMOUNT', size: 20000, currency: 'UAH' }));
  });

  it.each([0, 101])('rejects a percent of %i', async (size) => {
    await expectSqlState(db.manager.insert(Discount, await row({ size })), '23514');
  });

  it('rejects a percent that has a currency', async () => {
    await expectSqlState(db.manager.insert(Discount, await row({ currency: 'UAH' })), '23514');
  });

  it('rejects a fixed amount without a currency', async () => {
    await expectSqlState(
      db.manager.insert(Discount, await row({ type: 'FIXED_AMOUNT', size: 500, currency: null })),
      '23514',
    );
  });

  it.each(['', ' New clients', 'New clients ', 'x'.repeat(81)])(
    'rejects the name %j, which must be trimmed and 1 to 80 characters',
    async (name) => {
      await expectSqlState(db.manager.insert(Discount, await row({ name })), '23514');
    },
  );

  it('rejects an unknown type', async () => {
    await expectSqlState(db.manager.insert(Discount, await row({ type: 'BOGUS' as never })), '23514');
  });

  it('rejects two discounts with the same name in one business', async () => {
    const values = await row();
    await db.manager.insert(Discount, values);
    await expectSqlState(
      db.manager.insert(Discount, { ...values, position: 1, size: 10 }),
      '23505',
    );
  });
});
