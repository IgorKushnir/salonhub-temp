import 'reflect-metadata';
import { type ArgumentsHost, Logger } from '@nestjs/common';
import type { AbstractHttpAdapter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { DatabaseExceptionFilter } from './database-exception.filter';

// The filter logs unexpected errors; keep the test output clean.
Logger.overrideLogger(false);

function respond(code: string) {
  const reply = vi.fn();
  const adapter = { reply, isHeadersSent: () => false, end: vi.fn() };
  const host = { getArgByIndex: () => ({}) } as unknown as ArgumentsHost;
  const filter = new DatabaseExceptionFilter(adapter as unknown as AbstractHttpAdapter);
  filter.catch(new QueryFailedError('', [], Object.assign(new Error('db'), { code })), host);
  const [, body, status] = reply.mock.calls[0] as [unknown, { code?: string }, number];
  return { status, code: body.code };
}

describe('DatabaseExceptionFilter', () => {
  it.each([
    ['23505', 'UNIQUE_CONFLICT'],
    ['23P01', 'OVERLAP_CONFLICT'],
    ['23503', 'REFERENCE_CONFLICT'],
  ])('answers %s with 409 %s', (sqlState, code) => {
    expect(respond(sqlState)).toEqual({ status: 409, code });
  });

  it('does not hide other database errors behind a conflict', () => {
    expect(respond('42P01').status).toBe(500);
  });
});
