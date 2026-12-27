import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Statistics, StatisticsQuery } from '../schemas/statistics';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

/**
 * Totals of one week or month. While another period or employee of the same business loads, the
 * previous numbers stay (`isPlaceholderData`).
 */
export function useStatisticsQuery(business_id: string, query: StatisticsQuery) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.statistics(business_id, query),
    queryFn: () =>
      api.get<Statistics>(`/businesses/${business_id}/statistics`, { params: query }),
    // Visits change while the page is away.
    staleTime: 0,
    placeholderData: keepPreviousData,
  });
}
