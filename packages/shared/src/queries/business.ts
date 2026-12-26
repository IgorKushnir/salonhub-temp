import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  Business,
  CreateBusinessInput,
  SetWorkingHoursInput,
  UpdateBusinessInput,
  WorkingHour,
} from '../schemas/business';
import type { OwnedBusinessDetails, WorkingBusiness } from '../schemas/business-details';
import type { Location, SetLocationInput } from '../schemas/location';
import type { Paginated } from '../types';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

/** The user's own businesses in every status, newest first. */
export function useMyBusinessesQuery() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.myBusinesses,
    queryFn: ({ pageParam: page }) =>
      api.get<Paginated<Business>>('/businesses/mine', { params: { page } }),
    initialPageParam: 1,
    getNextPageParam: ({ page, page_size, total }) =>
      page * page_size < total ? page + 1 : undefined,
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

export function useCreateBusinessMutation() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateBusinessInput) => api.post<Business>('/businesses', input),
    onSuccess: (business) => {
      queryClient.setQueryData<OwnedBusinessDetails>(queryKeys.business(business.id), {
        ...business,
        my_role: 'OWNER',
        location: null,
        working_hours: [],
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBusinesses });
    },
  });
}

export function useUpdateBusinessMutation(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateBusinessInput) => api.patch<Business>(`/businesses/${id}`, input),
    onSuccess: (business) => remember(queryClient, id, business),
  });
}

/** Creates the location or replaces the whole of it. */
export function useSetLocationMutation(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SetLocationInput) => api.put<Location>(`/businesses/${id}/location`, input),
    onSuccess: (location) => remember(queryClient, id, { location }),
  });
}

/** Replaces the whole week. */
export function useSetWorkingHoursMutation(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SetWorkingHoursInput) =>
      api.put<WorkingHour[]>(`/businesses/${id}/working-hours`, input),
    onSuccess: (working_hours) => remember(queryClient, id, { working_hours }),
  });
}

export function useDeleteBusinessMutation(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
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
