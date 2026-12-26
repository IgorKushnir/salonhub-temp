import axios, {
  isAxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
} from 'axios';
import { toApiError } from './errors';

export interface ApiClientOptions {
  baseURL: string;
  /** Returns the current access token; called on every request. */
  getToken?: () => string | null | undefined;
  /** Called when the API answers 401 (e.g. clear the token and redirect to login). */
  onUnauthorized?: () => void;
  /**
   * Gets new tokens after a 401 (see `createTokenRefresher`). Resolves to `false` when the session
   * is over and rejects when the server could not be asked.
   */
  refresh?: (rejected_token: string) => Promise<boolean>;
  timeout?: number;
}

const BEARER = 'Bearer ';

type RetryConfig = AxiosRequestConfig & { is_retry?: boolean };

/**
 * Axios instance that adds `Authorization: Bearer <token>` and throws `ApiError`. With `refresh`,
 * a request rejected with 401 is repeated once with a new token.
 */
export function createAxiosInstance({
  baseURL,
  getToken,
  onUnauthorized,
  refresh,
  timeout = 15_000,
}: ApiClientOptions): AxiosInstance {
  const instance = axios.create({
    baseURL: baseURL.replace(/\/$/, ''),
    timeout,
    // A list is sent as a repeated key: `id=1&id=2`.
    paramsSerializer: { indexes: null },
  });

  let refreshing: Promise<boolean> | null = null;

  instance.interceptors.request.use((config) => {
    const token = getToken?.();
    if (token) config.headers.set('Authorization', `${BEARER}${token}`);
    return config;
  });

  instance.interceptors.response.use(
    (response) => response,
    async (error: unknown) => {
      const apiError = toApiError(error);
      if (!apiError.isUnauthorized) throw apiError;

      const config = isAxiosError(error) ? error.config : undefined;
      const header = config?.headers.get('Authorization');
      const sent = typeof header === 'string' ? header.slice(BEARER.length) : null;
      if (refresh && config && sent && !(config as RetryConfig).is_retry) {
        let renewed: boolean;
        try {
          // Another request may have renewed the token while this one was on its way.
          const current = getToken?.();
          renewed =
            Boolean(current && current !== sent) ||
            (await (refreshing ??= refresh(sent).finally(() => {
              refreshing = null;
            })));
        } catch {
          // Unknown whether the session is over, so the tokens are kept.
          throw apiError;
        }
        if (renewed) {
          const retry: RetryConfig = { ...config, is_retry: true };
          return instance.request(retry);
        }
      }
      onUnauthorized?.();
      throw apiError;
    },
  );

  return instance;
}

/** Thin typed service on top of axios: methods resolve to the response body. */
export function createApiClient(options: ApiClientOptions) {
  const http = createAxiosInstance(options);
  return {
    http,
    get: <T>(url: string, config?: AxiosRequestConfig) => http.get<T>(url, config).then((r) => r.data),
    post: <T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig) =>
      http.post<T>(url, body, config).then((r) => r.data),
    put: <T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig) =>
      http.put<T>(url, body, config).then((r) => r.data),
    patch: <T, B = unknown>(url: string, body?: B, config?: AxiosRequestConfig) =>
      http.patch<T>(url, body, config).then((r) => r.data),
    delete: <T>(url: string, config?: AxiosRequestConfig) => http.delete<T>(url, config).then((r) => r.data),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
