import { ApiError } from '@salonhub/shared/api';

/** Nothing is at this address. Also 400: the address contains something that is not an id. */
export const isMissing = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.status === 400);
