import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ApiError } from '../api';
import type { ClientDetails } from '../schemas/appointment';
import type {
  Client,
  ClientListItem,
  CreateClientInput,
  UpdateClientInput,
} from '../schemas/client';
import type { Paginated } from '../types';
import { useApi } from './api-provider';
import { queryKeys } from './keys';
import type { ErrorToastOptions } from './toast';
import { PAGES } from './pages';
import { FRESH } from './staff-cache';

/** Clients by name, for the owner and managers. While a new search loads, the old result stays. */
export function useClientsQuery(business_id: string, search = '', { enabled = true } = {}) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.clientList(business_id, search),
    queryFn: ({ pageParam: page }) =>
      api.get<Paginated<ClientListItem>>(`/businesses/${business_id}/clients`, {
        params: { page, ...(search && { search }) },
      }),
    ...PAGES,
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useClientQuery(business_id: string, id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.client(business_id, id),
    queryFn: () => api.get<ClientDetails>(`/businesses/${business_id}/clients/${id}`),
    ...FRESH,
  });
}

/** Another client has the contact: the form shows it at the field, with a link to that client. */
const isContactTaken = (error: unknown) =>
  error instanceof ApiError &&
  (error.code === 'CLIENT_PHONE_TAKEN' || error.code === 'CLIENT_EMAIL_TAKEN') &&
  Boolean((error.data as { client_id?: string | null } | undefined)?.client_id);

export function useCreateClientMutation(business_id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'client_created', isAtField: isContactTaken },
    mutationFn: (input: CreateClientInput) =>
      api.post<Client>(`/businesses/${business_id}/clients`, input),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: queryKeys.clients(business_id) }),
  });
}

/** Visits show the name and phone of the client, so they load again too. */
export function useUpdateClientMutation(business_id: string, id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { isAtField: isContactTaken },
    mutationFn: (input: UpdateClientInput) =>
      api.patch<Client>(`/businesses/${business_id}/clients/${id}`, input),
    onSuccess: (saved) => {
      queryClient.setQueryData<ClientDetails>(
        queryKeys.client(business_id, id),
        (client) => client && { ...client, ...saved },
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.clients(business_id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.appointments(business_id) });
    },
  });
}

export function useDeleteClientMutation(
  business_id: string,
  id: string,
  options?: ErrorToastOptions,
) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'client_deleted', ...options },
    mutationFn: () => api.delete<void>(`/businesses/${business_id}/clients/${id}`),
    onSuccess: () => {
      // The page of the client may still be open for a moment, and would answer 404.
      queryClient.removeQueries({ queryKey: queryKeys.clients(business_id), type: 'inactive' });
      const one = queryKeys.client(business_id, id);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.clients(business_id),
        predicate: ({ queryKey }) => queryKey.at(-1) !== one.at(-1),
      });
      void queryClient.invalidateQueries({ queryKey: queryKeys.appointments(business_id) });
    },
  });
}
