import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  type Business,
  type CreateBusinessInput,
  REVIEW_REQUIREMENTS,
  type ReviewRequirement,
  type SetWorkingHoursInput,
  type UpdateBusinessInput,
  type WorkingHour,
} from '../schemas/business';
import type { OwnedBusinessDetails, WorkingBusiness } from '../schemas/business-details';
import type { Location, SetLocationInput } from '../schemas/location';
import type { Paginated } from '../types';
import { useApi } from './api-provider';
import { queryKeys } from './keys';
import type { ToastMeta } from './toast';
import { PAGES } from './pages';

/** The user's own businesses in every status, newest first. */
export function useMyBusinessesQuery() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.myBusinesses,
    queryFn: ({ pageParam: page }) =>
      api.get<Paginated<Business>>('/businesses/mine', { params: { page } }),
    ...PAGES,
  });
}

/** Businesses of others where the user is an active manager or employee. */
export function useWorkingBusinessesQuery() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.workingBusinesses,
    queryFn: () => api.get<WorkingBusiness[]>('/businesses/working'),
  });
}

/** One business with its location and working hours, for the people who work in it. */
export function useBusinessQuery(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.business(id),
    queryFn: () => api.get<OwnedBusinessDetails>(`/businesses/${id}`),
  });
}

/** Changes the loaded business and lets the list load again, because it shows the same fields. */
function remember(queryClient: QueryClient, id: string, changes: Partial<OwnedBusinessDetails>) {
  queryClient.setQueryData<OwnedBusinessDetails>(
    queryKeys.business(id),
    (business) => business && { ...business, ...changes },
  );
  void queryClient.invalidateQueries({ queryKey: queryKeys.myBusinesses });
}

/** Like `remember`, when a part that an approval needs has been saved. */
function rememberPart(
  queryClient: QueryClient,
  id: string,
  part: ReviewRequirement,
  changes: Partial<OwnedBusinessDetails>,
) {
  const missing = queryClient.getQueryData<OwnedBusinessDetails>(
    queryKeys.business(id),
  )?.missing_for_review;
  remember(queryClient, id, {
    ...changes,
    ...(missing && { missing_for_review: missing.filter((other) => other !== part) }),
  });
}

export function useCreateBusinessMutation() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'business_created', fieldCodes: ['SLUG_TAKEN'] },
    mutationFn: (input: CreateBusinessInput) => api.post<Business>('/businesses', input),
    onSuccess: (business) => {
      queryClient.setQueryData<OwnedBusinessDetails>(queryKeys.business(business.id), {
        ...business,
        my_role: 'OWNER',
        location: null,
        working_hours: [],
        submitted_at: null,
        missing_for_review: [...REVIEW_REQUIREMENTS],
        latest_decision: null,
        has_unapproved_changes: false,
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBusinesses });
    },
  });
}

/** `success` is for a page whose values need no approval, so that it does not speak of one. */
export function useUpdateBusinessMutation(id: string, { success }: Pick<ToastMeta, 'success'> = {}) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: {
      success:
        success ??
        ((business) =>
          (business as Business).status === 'PENDING_REVIEW' ? 'saved_waiting' : 'saved'),
      fieldCodes: ['SLUG_TAKEN'],
    },
    mutationFn: (input: UpdateBusinessInput) => api.patch<Business>(`/businesses/${id}`, input),
    onSuccess: (business) => {
      remember(queryClient, id, business);
      // It may have begun to wait for approval, or a hidden one may need an approval now. This
      // answer does not say that.
      if (business.status === 'PENDING_REVIEW' || business.status === 'HIDDEN') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.business(id), exact: true });
      }
    },
  });
}

/** Creates the location or replaces the whole of it. */
export function useSetLocationMutation(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SetLocationInput) => api.put<Location>(`/businesses/${id}/location`, input),
    onSuccess: (location) => rememberPart(queryClient, id, 'location', { location }),
  });
}

/** Replaces the whole week. */
export function useSetWorkingHoursMutation(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SetWorkingHoursInput) =>
      api.put<WorkingHour[]>(`/businesses/${id}/working-hours`, input),
    onSuccess: (working_hours) => rememberPart(queryClient, id, 'working_hours', { working_hours }),
  });
}

/** A change of the status that the owner decides. The answer is the whole business. */
function useStatusMutation(
  id: string,
  action: 'submit' | 'hide' | 'show',
  success: ToastMeta['success'],
) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success },
    mutationFn: () => api.post<OwnedBusinessDetails>(`/businesses/${id}/${action}`),
    onSuccess: (business) => remember(queryClient, id, business),
    // Refused, for example, because somebody has deleted the last procedure.
    onError: () =>
      void queryClient.invalidateQueries({ queryKey: queryKeys.business(id), exact: true }),
  });
}

/** Sends the business to the admins of SalonHub, who decide whether it becomes public. */
export const useSubmitBusinessMutation = (id: string) => useStatusMutation(id, 'submit', 'business_sent');
/** Takes a public business out of view. */
export const useHideBusinessMutation = (id: string) => useStatusMutation(id, 'hide', 'business_hidden');
/** Makes a hidden business public again, or sends it for approval when its texts were changed. */
export const useShowBusinessMutation = (id: string) =>
  useStatusMutation(id, 'show', (business) =>
    (business as Business).status === 'PENDING_REVIEW' ? 'business_sent' : 'business_shown',
  );

export function useDeleteBusinessMutation(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'business_deleted' },
    mutationFn: () => api.delete<void>(`/businesses/${id}`),
    onSuccess: () => {
      const queryKey = queryKeys.business(id);
      queryClient.removeQueries({ queryKey, type: 'inactive' });
      // Its page may still be open for a moment. Without the data it would ask for the business
      // again and show that it was not found, so there it only becomes outdated.
      void queryClient.invalidateQueries({ queryKey, refetchType: 'none' });
      // Taken out at once, so that the list does not show it while it loads again.
      queryClient.setQueryData<InfiniteData<Paginated<Business>>>(
        queryKeys.myBusinesses,
        (list) =>
          list && {
            ...list,
            pages: list.pages.map((page) => ({
              ...page,
              items: page.items.filter((business) => business.id !== id),
            })),
          },
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBusinesses });
    },
  });
}
