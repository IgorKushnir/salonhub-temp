import { useQuery } from '@tanstack/react-query';
import type { CatalogTree } from '../schemas/catalog';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

/** Active categories with their groups and templates, named in the given language. */
export function useCatalogQuery(locale: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.catalog(locale),
    queryFn: () => api.get<CatalogTree>('/catalog', { params: { locale } }),
  });
}
