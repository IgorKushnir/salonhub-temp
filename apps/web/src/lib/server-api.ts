import { createApiClient } from '@salonhub/shared/api';
import {
  type FetchInfiniteQueryOptions,
  type FetchQueryOptions,
  QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { cache } from 'react';

/** The API for server components. It has no tokens: a public page is the same for everybody. */
export const serverApi = createApiClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000',
});

/** One for each request, so that the layout, the metadata and the page ask the API only once. */
const requestQueries = cache(
  () => new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } }),
);

/** Loads public data. A failure is thrown: a static page then keeps its last good version. */
export const load = <T, E, D, K extends QueryKey>(options: FetchQueryOptions<T, E, D, K>) =>
  requestQueries().fetchQuery(options);

/** Like `load`, for the first page of a list that the browser continues. */
export const loadFirstPage = <T, E, D, K extends QueryKey, P>(
  options: FetchInfiniteQueryOptions<T, E, D, K, P>,
) => requestQueries().fetchInfiniteQuery(options);
