import {
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { ClientVisit, CreateReviewInput, MyReview, VisitPeriod } from '../schemas/review';
import type { BusinessReviewPage, Paginated } from '../types';
import { useApi } from './api-provider';
import { queryKeys } from './keys';
import { PAGES } from './pages';
import type { ErrorToastOptions } from './toast';

/** The visits the signed-in user booked, with their reviews. */
export function useMyVisitsQuery(period: VisitPeriod) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.myVisits(period),
    queryFn: ({ pageParam: page }) =>
      api.get<Paginated<ClientVisit>>('/me/visits', { params: { period, page } }),
    ...PAGES,
    // Staff change visits and answer reviews meanwhile.
    staleTime: 0,
  });
}

/** The reviews the signed-in user wrote, the newest first. */
export function useMyReviewsQuery() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.myReviews,
    queryFn: ({ pageParam: page }) =>
      api.get<Paginated<MyReview>>('/me/reviews', { params: { page } }),
    ...PAGES,
    // Staff answer reviews and admins hide them meanwhile.
    staleTime: 0,
  });
}

/** The rating and the reviews of the public pages. */
const publicChanged = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: ['public', 'business'] });

/** Loads the visits again also after a refusal: the visit may have a review already. */
export function useCreateReviewMutation(options?: ErrorToastOptions) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'review_sent', ...options },
    mutationFn: (input: CreateReviewInput) => api.post<void>('/reviews', input),
    onSettled: () => {
      void publicChanged(queryClient);
      return queryClient.invalidateQueries({ queryKey: queryKeys.allMyVisits });
    },
  });
}

/** Reviews of a business for its owner and managers. */
export function useManagedReviewsQuery(business_id: string, unanswered: boolean) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.businessReviewList(business_id, unanswered),
    queryFn: ({ pageParam: page }) =>
      api.get<BusinessReviewPage>(`/businesses/${business_id}/reviews`, {
        params: { page, unanswered },
      }),
    ...PAGES,
    staleTime: 0,
  });
}

/** How many published reviews wait for a reply. */
export function useUnansweredReviewsQuery(business_id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.unansweredReviews(business_id),
    queryFn: () =>
      api.get<BusinessReviewPage>(`/businesses/${business_id}/reviews`, {
        params: { unanswered: true, page_size: 1 },
      }),
    select: (page) => page.unanswered,
    staleTime: 0,
  });
}

function useReplyChange<T>(
  business_id: string,
  success: 'reply_saved' | 'reply_deleted',
  send: (input: T) => Promise<void>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success },
    mutationFn: send,
    onSettled: () => {
      void publicChanged(queryClient);
      return queryClient.invalidateQueries({ queryKey: queryKeys.businessReviews(business_id) });
    },
  });
}

export function useSaveReplyMutation(business_id: string, review_id: string) {
  const api = useApi();
  return useReplyChange(business_id, 'reply_saved', (reply_text: string) =>
    api.put<void>(`/businesses/${business_id}/reviews/${review_id}/reply`, { reply_text }),
  );
}

export function useDeleteReplyMutation(business_id: string, review_id: string) {
  const api = useApi();
  return useReplyChange<void>(business_id, 'reply_deleted', () =>
    api.delete<void>(`/businesses/${business_id}/reviews/${review_id}/reply`),
  );
}
