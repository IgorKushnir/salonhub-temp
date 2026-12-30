import { BusinessQuerySchema } from '@salonhub/shared';
import type { DataSource } from 'typeorm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { connect, recreateMigratedDatabase, testDatabaseUrl } from '../test/database';
import { markets } from '../test/market';
import { PublicBusinessService } from './public-business.service';
import { BusinessAccessService } from './business-access.service';
import { DisabledImageStorage } from '../media/image-storage';
import { MediaService } from '../media/media.service';
import { ProcedureService } from '../procedure/procedure.service';

// Its own database, because so many rows would slow down the tests that run next to it.
const url = testDatabaseUrl('_test_search');
let db: DataSource;
beforeAll(async () => {
  await recreateMigratedDatabase(url);
  db = await connect(url);
});
afterAll(() => db?.destroy());

const LIMIT_MS = 200;
const TRIES = 20;

const { make, market, group } = markets(() => ({ db }));

it('uses the index, and is fast with 20,000 businesses of ten procedures', async () => {
  const { city } = await market();
  const owner = await make.user();
  const nails = await group('Speed', 'Швидкість');
  // Without the triggers and foreign keys, which would only slow down the preparation.
  await db.transaction(async (manager) => {
    await manager.query(`SET LOCAL session_replication_role = replica`);
    await manager.query(
      `INSERT INTO businesses (owner_id, type, name, slug, category_id, status, published_at)
       SELECT $1, 'SALON', 'Speed ' || md5(n::text), 'speed-' || n, $2, 'PUBLISHED', now()
       FROM generate_series(1, 20000) AS n`,
      [owner.id, nails.category_id],
    );
    await manager.query(
      `INSERT INTO business_locations (business_id, city_id, address, geo)
       SELECT id, $1, 'Street', ST_SetSRID(ST_MakePoint(30.5, 50.4), 4326)::geography
       FROM businesses`,
      [city.id],
    );
    await manager.query(
      `INSERT INTO procedures (business_id, group_id, name, duration_min, price, price_type, status)
       SELECT id, $1, 'Service ' || md5(id::text || n), 60, 100, 'FIXED', 'ACTIVE'
       FROM businesses, generate_series(1, 10) AS n`,
      [nails.id],
    );
    await manager.query(
      'INSERT INTO business_search SELECT id, business_words(id) FROM businesses',
    );
  });
  await db.query('VACUUM ANALYZE');

  const service = new PublicBusinessService(
    db,
    new ProcedureService(
      db,
      new BusinessAccessService(db),
      new MediaService(db, new DisabledImageStorage()),
    ),
  );
  const search = async (q: string) => {
    let ms = Infinity;
    let total = 0;
    // The best of several, because other programs keep the computer busy. A slow search fails all.
    for (let i = 0; i < TRIES && (i < 3 || ms >= LIMIT_MS); i++) {
      const start = performance.now();
      ({ total } = await service.search(BusinessQuerySchema.parse({ q, city: city.slug })));
      ms = Math.min(ms, performance.now() - start);
    }
    return { q, total, ms };
  };
  const results = [await search('speed a1'), await search('serv ab12'), await search('speed')];
  console.info(
    'Text search in 20,000 businesses:',
    results.map(({ q, total, ms }) => `"${q}" ${total} in ${ms.toFixed(0)} ms`).join(', '),
  );
  expect(results[2]!.total).toBe(20000);
  for (const { ms } of results) expect(ms).toBeLessThan(LIMIT_MS);

  const plan = await db.transaction(async (manager) => {
    await manager.query('SET LOCAL enable_seqscan = off');
    return manager.query(
      `EXPLAIN SELECT business_id FROM business_search WHERE words @@ CAST($1 AS tsquery)`,
      [`'ab12':*`],
    ) as Promise<object[]>;
  });
  expect(JSON.stringify(plan)).toContain('ix_business_search_words');
}, 90_000);
