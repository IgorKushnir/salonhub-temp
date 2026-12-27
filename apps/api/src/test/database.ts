import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { DataSource, QueryFailedError } from 'typeorm';
import { expect } from 'vitest';
import { databaseOptions, loadEnv } from '../database/options';

/** Tests never touch the development database: they use `<name>_test` on the same server. */
export function testDatabaseUrl(suffix = '_test'): string {
  loadEnv();
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set (see .env.example)');
  const url = new URL(process.env.DATABASE_URL);
  url.pathname += suffix;
  return url.toString();
}

const TEMPLATE = '_test_template';
const databaseName = (url: string) => new URL(url).pathname.slice(1);

/** Migrates the database that the others are copied from. Nothing may connect to it later. */
export async function createTemplate(): Promise<void> {
  const url = testDatabaseUrl(TEMPLATE);
  await recreateDatabase(url);
  const db = await connect(url);
  try {
    await db.runMigrations();
  } finally {
    await db.destroy();
  }
}

/** Drops a test database and creates it with all migrations, much faster than by running them. */
export const recreateMigratedDatabase = (url: string) =>
  recreateDatabase(url, databaseName(testDatabaseUrl(TEMPLATE)));

/** Drops and creates a test database: empty, or as a copy of another one. */
export async function recreateDatabase(url: string, template?: string): Promise<void> {
  const name = databaseName(url);
  if (!name.includes('_test')) throw new Error(`Refusing to recreate "${name}"`);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const server = await new DataSource({ type: 'postgres', url: admin.toString() }).initialize();
  try {
    await server.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await server.query(`CREATE DATABASE "${name}"${template ? ` TEMPLATE "${template}"` : ''}`);
  } finally {
    await server.destroy();
  }
}

export const connect = (url = testDatabaseUrl()) =>
  new DataSource(databaseOptions(url)).initialize();

/** Asserts that a statement fails with a SQLSTATE. */
export async function expectSqlState(promise: Promise<unknown>, code: string): Promise<void> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(QueryFailedError);
  expect((error as QueryFailedError<Error & { code: string }>).driverError.code).toBe(code);
}

export const uniqueSlug = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}`;
export const uniquePhone = () => `+380${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;
