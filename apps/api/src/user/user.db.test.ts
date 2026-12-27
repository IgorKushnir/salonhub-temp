import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthIdentity, User } from '../database/entities';
import { connect, expectSqlState, uniquePhone, uniqueSlug } from '../test/database';
import { factories } from '../test/factories';

let db: DataSource;
const make = factories(() => db);
beforeAll(async () => {
  db = await connect();
});
afterAll(() => db?.destroy());

describe('identity constraints', () => {
  it('keeps email unique regardless of letter case', async () => {
    const name = uniqueSlug('anna');
    await make.user({ email: `${name}@example.com` });
    await expectSqlState(make.user({ email: `${name.toUpperCase()}@Example.com` }), '23505');
  });

  it('keeps phone unique, and both contacts optional', async () => {
    const phone = uniquePhone();
    await make.user({ email: null, phone });
    await expectSqlState(make.user({ phone }), '23505');
    await expectSqlState(make.user({ email: null }), '23514');
  });

  it('links a provider account to one user', async () => {
    const identity = { provider: 'APPLE' as const, provider_subject: uniqueSlug('a') };
    const [a, b] = await Promise.all([make.user(), make.user()]);
    await db.manager.insert(AuthIdentity, { ...identity, user_id: a.id });
    await expectSqlState(db.manager.insert(AuthIdentity, { ...identity, user_id: b.id }), '23505');
    await db.manager.insert(AuthIdentity, { ...identity, provider: 'GOOGLE', user_id: b.id });
  });

  it('stores secrets only as hashes', () => {
    const secrets = db.entityMetadatas
      .flatMap((entity) => entity.columns.map((column) => column.databaseName))
      .filter((column) => /password|token|code/.test(column))
      // The public number of a settlement in the state register.
      .filter((column) => column !== 'katottg_code');
    expect(secrets.sort()).toEqual([
      'code_hash',
      'password_hash',
      'refresh_token_hash',
      'token_hash',
      'token_hash',
    ]);
    expect(db.getMetadata(User).columns.map((c) => c.databaseName)).not.toContain('password');
  });
});
