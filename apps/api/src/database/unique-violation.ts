import { QueryFailedError } from 'typeorm';

/** Name of the violated unique constraint or index, or `null` for any other error. */
export function violatedUnique(error: unknown): string | null {
  if (!(error instanceof QueryFailedError)) return null;
  const { code, constraint } = error.driverError as { code?: string; constraint?: string };
  return code === '23505' ? (constraint ?? '') : null;
}
