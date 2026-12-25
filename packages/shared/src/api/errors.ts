import { isAxiosError } from 'axios';

/** Normalized error thrown by every API call. */
export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string | null;
  readonly data: unknown;

  constructor(message: string, opts: { status?: number | null; code?: string | null; data?: unknown } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = opts.status ?? null;
    this.code = opts.code ?? null;
    this.data = opts.data;
  }

  get isUnauthorized() {
    return this.status === 401;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: string | string[]; code?: string } | undefined;
    const serverMessage = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    return new ApiError(serverMessage ?? error.message, {
      status: error.response?.status ?? null,
      // The API's own code, for example `EMAIL_TAKEN`; axios's code when there was no such answer.
      code: data?.code ?? error.code ?? null,
      data: error.response?.data,
    });
  }
  return new ApiError(error instanceof Error ? error.message : 'Unknown error');
}
