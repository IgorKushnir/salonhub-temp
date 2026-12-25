export interface HealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

/** Body of every error response of the API. */
export interface ApiError {
  statusCode: number;
  /** Stable, machine-readable reason, for example `VALIDATION_FAILED`. */
  code: string;
  message: string;
  /** Present on validation errors. */
  issues?: { path: (string | number)[]; message: string }[];
}
