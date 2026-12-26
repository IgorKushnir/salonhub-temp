'use client';

import { Notice } from '@salonhub/shared/components';
import type { ReactNode } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { isMissing } from '@/lib/is-missing';

interface Query<T> {
  data: T | undefined;
  error: unknown;
  isError: boolean;
  refetch: () => unknown;
}

export interface QueryLoaderProps<T extends unknown[]> {
  queries: [...{ [K in keyof T]: Query<T[K]> }];
  /** Shown when one of them answers that there is nothing at this address. */
  notFound: string;
  children: (...data: T) => ReactNode;
}

/** Shows the content when everything it needs has loaded. */
export function QueryLoader<T extends unknown[]>({
  queries,
  notFound,
  children,
}: QueryLoaderProps<T>) {
  const all = queries as Query<unknown>[];
  if (all.some(({ error }) => isMissing(error))) return <Notice tone="error">{notFound}</Notice>;
  const missing = all.filter(({ data }) => data === undefined);
  if (missing.some(({ isError }) => isError)) {
    return <LoadFailed onRetry={() => missing.forEach((query) => void query.refetch())} />;
  }
  if (missing.length) return null;
  return children(...(all.map(({ data }) => data) as T));
}
