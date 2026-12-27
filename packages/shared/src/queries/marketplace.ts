import {
  type InfiniteData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { BusinessQueryInput } from '../schemas/location';
import type { PublicReview } from '../schemas/review';
import type { Paginated } from '../types';
import { useApi } from './api-provider';
import { publicQueries } from './public';

/** A filtered list of businesses. It is loaded again whenever its page is opened. */
export function useBusinessSearchQuery(query: BusinessQueryInput, enabled: boolean) {
  return useQuery({ ...publicQueries.businesses(useApi(), query), enabled, staleTime: 0 });
}

/** Cities with published businesses; the largest ones for an empty text. */
export function useCitySearchQuery(search: string) {
  return useQuery(publicQueries.citySearch(useApi(), search));
}

/** Published reviews, the newest first. The first page comes from the server. */
export function useBusinessReviewsQuery(
  slug: string,
  initialData: InfiniteData<Paginated<PublicReview>, number>,
) {
  return useInfiniteQuery({
    ...publicQueries.reviews(useApi(), slug),
    initialData,
    // Not to load again what has just come with the page.
    staleTime: 60_000,
  });
}

/** Asks whether a category has businesses in a city. A failed request counts as "no". */
export function useHasCategory() {
  const api = useApi();
  const queryClient = useQueryClient();
  return async (city: string, category: string): Promise<boolean> => {
    try {
      const slugs = await queryClient.fetchQuery(publicQueries.cityCategories(api, city));
      return slugs.includes(category);
    } catch {
      return false;
    }
  };
}
