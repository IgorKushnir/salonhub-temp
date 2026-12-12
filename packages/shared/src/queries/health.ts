import { useQuery } from '@tanstack/react-query';
import type { HealthResponse } from '../types';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

export function useHealthQuery() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: () => api.get<HealthResponse>('/health'),
  });
}
