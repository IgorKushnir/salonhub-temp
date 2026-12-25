import { existsSync } from 'node:fs';
import type { DataSourceOptions } from 'typeorm';
import * as entities from './entities';
import * as migrations from './migrations';
import { NamingStrategy } from './naming-strategy';

/** Loads `.env` for scripts that run outside Nest. Variables that are already set win. */
export function loadEnv(): void {
  for (const path of ['.env', '../../.env']) {
    if (existsSync(path)) process.loadEnvFile(path);
  }
}

export function databaseOptions(url = process.env.DATABASE_URL) {
  if (!url) throw new Error('DATABASE_URL is not set (see .env.example)');
  return {
    type: 'postgres',
    url,
    entities: Object.values(entities),
    migrations: Object.values(migrations),
    namingStrategy: new NamingStrategy(),
    // The schema changes only through migrations.
    synchronize: false,
    // `gen_random_uuid()` is built into PostgreSQL; extensions are created by migrations.
    uuidExtension: 'pgcrypto',
    installExtensions: false,
  } satisfies DataSourceOptions;
}
