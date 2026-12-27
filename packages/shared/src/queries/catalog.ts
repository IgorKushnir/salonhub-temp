import { useQuery } from '@tanstack/react-query';
import { useApi } from './api-provider';
import { publicQueries } from './public';

/** Active categories with their groups, named in the given language. */
export function useCatalogQuery(locale: string) {
  return useQuery(publicQueries.catalog(useApi(), locale));
}
