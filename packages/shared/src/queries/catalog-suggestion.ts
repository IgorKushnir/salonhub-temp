import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CatalogSuggestion,
  CreateCatalogSuggestionInput,
} from '../schemas/catalog-suggestion';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

/** What the business has suggested for the catalog, newest first. Only for owners and managers. */
export function useCatalogSuggestionsQuery(business_id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.catalogSuggestions(business_id),
    queryFn: () => api.get<CatalogSuggestion[]>(`/businesses/${business_id}/catalog-suggestions`),
  });
}

export function useCreateCatalogSuggestionMutation(business_id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'suggestion_sent' },
    mutationFn: (input: CreateCatalogSuggestionInput) =>
      api.post<CatalogSuggestion>(`/businesses/${business_id}/catalog-suggestions`, input),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: queryKeys.catalogSuggestions(business_id) }),
  });
}
