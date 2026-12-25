import { expect } from 'vitest';
import type { z } from 'zod';

export const ID = '3f2b8c1e-5d47-4a9b-8c6d-1e2f3a4b5c6d';
export const ID2 = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
export const NAME = { en: 'Hair', ua: 'Волосся' };
export const NOW = '2026-01-05T08:00:00.000Z';

/** Dotted paths of the issues a value produces; empty when it is valid. */
export function issues(schema: z.ZodType, value: unknown): string[] {
  const result = schema.safeParse(value);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
}

export function expectValid(schema: z.ZodType, value: unknown) {
  expect(issues(schema, value)).toEqual([]);
}
