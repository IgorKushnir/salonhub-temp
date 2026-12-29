import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BusinessCard } from '../schemas/business-details';
import type { FavoriteState } from '../schemas/favorite';
import type { Paginated } from '../types';
import { useApi } from './api-provider';
import { queryKeys } from './keys';
import { PAGES } from './pages';

/** The businesses the signed-in user has saved, the last saved first. */
export function useMyFavoritesQuery() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.myFavorites,
    queryFn: ({ pageParam: page }) =>
      api.get<Paginated<BusinessCard>>('/me/favorites', { params: { page } }),
    ...PAGES,
    // Saved and removed on other pages meanwhile.
    staleTime: 0,
  });
}

/** Whether the signed-in user has saved a business; a visitor has not. */
export function useFavoriteQuery(business_id: string, enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.favorite(business_id),
    queryFn: () => api.get<FavoriteState>(`/favorites/${business_id}`),
    enabled,
  });
}

/** Saves or removes a business. The answer is shown before the API has given it. */
export function useSetFavoriteMutation(business_id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  const queryKey = queryKeys.favorite(business_id);
  return useMutation({
    meta: {
      success: (_, is_favorite) => (is_favorite ? 'favorite_added' : 'favorite_removed'),
    },
    mutationFn: (is_favorite: boolean) =>
      is_favorite
        ? api.put<void>(`/favorites/${business_id}`)
        : api.delete<void>(`/favorites/${business_id}`),
    onMutate: async (is_favorite) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<FavoriteState>(queryKey);
      queryClient.setQueryData<FavoriteState>(queryKey, { is_favorite });
      return { previous };
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.myFavorites }),
    onError: (_error, is_favorite, context) => {
      queryClient.setQueryData<FavoriteState>(
        queryKey,
        context?.previous ?? { is_favorite: !is_favorite },
      );
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}
