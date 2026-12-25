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

/** Drops and creates an empty test database. */
export async function recreateDatabase(url: string): Promise<void> {
  const name = new URL(url).pathname.slice(1);
  if (!name.includes('_test')) throw new Error(`Refusing to recreate "${name}"`);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const server = await new DataSource({ type: 'postgres', url: admin.toString() }).initialize();
  try {
    await server.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await server.query(`CREATE DATABASE "${name}"`);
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
