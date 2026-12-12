import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { toApiError } from './errors';

export interface ApiClientOptions {
  baseURL: string;
  /** Returns the current access token; called on every request. */
  getToken?: () => string | null | undefined;
  /** Called when the API answers 401 (e.g. clear the token and redirect to login). */
  onUnauthorized?: () => void;
  timeout?: number;
}

/** Axios instance that adds `Authorization: Bearer <token>` and throws `ApiError`. */
export function createAxiosInstance({
  baseURL,
  getToken,
  onUnauthorized,
  timeout = 15_000,
}: ApiClientOptions): AxiosInstance {
  const instance = axios.create({ baseURL: baseURL.replace(/\/$/, ''), timeout });

  instance.interceptors.request.use((config) => {
    const token = getToken?.();
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
    return config;
  });

  instance.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      const apiError = toApiError(error);
      if (apiError.isUnauthorized) onUnauthorized?.();
      return Promise.reject(apiError);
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
