import { type ArgumentsHost, Catch } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';
import { conflict } from '../errors';

/** SQLSTATE → stable error code. The database is the last line of defence for these rules. */
const CONFLICTS: Record<string, [code: string, message: string]> = {
  '23505': ['UNIQUE_CONFLICT', 'Such a record already exists'],
  '23P01': ['OVERLAP_CONFLICT', 'The time is already taken'],
  '23503': ['REFERENCE_CONFLICT', 'The record is referenced by, or references, another record'],
};

export function toConflict(error: unknown) {
  if (!(error instanceof QueryFailedError)) return null;
  const known = CONFLICTS[(error.driverError as { code?: string }).code ?? ''];
  return known ? conflict(...known) : null;
}

/** Answers unique, exclusion and foreign-key violations with 409; anything else as usual. */
@Catch(QueryFailedError)
export class DatabaseExceptionFilter extends BaseExceptionFilter {
  public override catch(error: QueryFailedError, host: ArgumentsHost) {
    super.catch(toConflict(error) ?? error, host);
  }
}
