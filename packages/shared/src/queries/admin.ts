import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ApiError } from '../api';
import {
  type Admin,
  type AdminBusinessDetails,
  type AdminBusinessItem,
  type AdminInvite,
  type AdminInvitePreview,
  AdminInviteSchema,
  type AdminSuggestion,
  type CreateAdminInviteInput,
  type CreatedAdminInvite,
  type ReviewDecisionInput,
  type SuggestionDecisionInput,
} from '../schemas/admin';
import type { User } from '../schemas/identity';
import type { Paginated } from '../types';
import { useApi } from './api-provider';
import { INVITE_NOT_VALID } from './invite';
import { queryKeys } from './keys';
import type { ToastMeta } from './toast';
import { PAGES } from './pages';

/** Takes one item out of a loaded list at once, so that it is not shown while the list reloads. */
function takeOut<T extends { id: string }>(
  queryClient: QueryClient,
  queryKey: readonly string[],
  id: string,
) {
  queryClient.setQueryData<InfiniteData<Paginated<T>>>(queryKey, (list) => {
    if (!list?.pages.some(({ items }) => items.some((item) => item.id === id))) return list;
    return {
      ...list,
      pages: list.pages.map((page) => ({
        ...page,
        total: page.total - 1,
        items: page.items.filter((item) => item.id !== id),
      })),
    };
  });
  void queryClient.invalidateQueries({ queryKey });
}

/** Businesses that wait for approval, the longest waiting first. */
export function useAdminBusinessesQuery() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.adminBusinesses,
    queryFn: ({ pageParam: page }) =>
      api.get<Paginated<AdminBusinessItem>>('/admin/businesses', { params: { page } }),
    ...PAGES,
  });
}

/**
 * One business as an admin sees it. It loads again only when it is told to: a decision is about the
 * version on the screen, so that must not be replaced silently.
 */
export function useAdminBusinessQuery(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.adminBusiness(id),
    queryFn: () => api.get<AdminBusinessDetails>(`/admin/businesses/${id}`),
    gcTime: 0,
    staleTime: Infinity,
  });
}

export function useDecideBusinessMutation(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: {
      success: (_, decision) =>
        (decision as ReviewDecisionInput).action === 'APPROVE'
          ? 'business_approved'
          : 'business_rejected',
    },
    mutationFn: (decision: ReviewDecisionInput) =>
      api.post<AdminBusinessDetails>(`/admin/businesses/${id}/decision`, decision),
    onSuccess: (details) => {
      queryClient.setQueryData(queryKeys.adminBusiness(id), details);
      takeOut(queryClient, queryKeys.adminBusinesses, id);
      // An admin may work in this business too.
      void queryClient.invalidateQueries({ queryKey: queryKeys.business(id), exact: true });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBusinesses });
    },
    // Refused: the business is not what the page shows. Without an answer nothing is known.
    onError: (error) => {
      if (!(error instanceof ApiError && error.status)) return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminBusiness(id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses });
    },
  });
}

/** Suggestions for the catalog that wait for an answer, the oldest first. */
export function useAdminSuggestionsQuery() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.adminSuggestions,
    queryFn: ({ pageParam: page }) =>
      api.get<Paginated<AdminSuggestion>>('/admin/catalog-suggestions', { params: { page } }),
    ...PAGES,
  });
}

export function useDecideSuggestionMutation({
  successMessage,
}: Pick<ToastMeta, 'successMessage'> = {}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const reloadCatalog = () => void queryClient.invalidateQueries({ queryKey: queryKeys.catalogs });
  return useMutation({
    meta: { successMessage, fieldCodes: ['SLUG_TAKEN'] },
    mutationFn: ({ id, decision }: { id: string; decision: SuggestionDecisionInput }) =>
      api.post<void>(`/admin/catalog-suggestions/${id}/decision`, decision),
    onSuccess: (_, { id }) => {
      takeOut(queryClient, queryKeys.adminSuggestions, id);
      reloadCatalog();
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminSuggestions });
      reloadCatalog();
    },
  });
}

export function useAdminsQuery() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.admins,
    queryFn: () => api.get<Admin[]>('/admin/admins'),
  });
}

/** Also ends the invites which that admin has created. */
export function useRemoveAdminMutation() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'admin_removed' },
    mutationFn: (id: string) => api.delete<void>(`/admin/admins/${id}`),
    onSuccess: (_, id) =>
      queryClient.setQueryData<Admin[]>(queryKeys.admins, (admins) =>
        admins?.filter((admin) => admin.id !== id),
      ),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.admins });
      void queryClient.invalidateQueries({ queryKey: queryKeys.adminInvites });
    },
  });
}

/** Pending invites for new admins, without their links. */
export function useAdminInvitesQuery() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.adminInvites,
    queryFn: () => api.get<AdminInvite[]>('/admin/invites'),
  });
}

/** The answer has the token of the link. It exists only there: the cached invite is without it. */
export function useCreateAdminInviteMutation() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'admin_invite_created' },
    mutationFn: (input: CreateAdminInviteInput) =>
      api.post<CreatedAdminInvite>('/admin/invites', input),
    onSuccess: (created) =>
      queryClient.setQueryData<AdminInvite[]>(queryKeys.adminInvites, (invites) => {
        const email = created.email.toLowerCase();
        return (
          invites && [
            AdminInviteSchema.parse(created),
            // The new link replaces an earlier one for the same email.
            ...invites.filter((invite) => invite.email.toLowerCase() !== email),
          ]
        );
      }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.adminInvites }),
  });
}

export function useRevokeAdminInviteMutation() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'admin_invite_revoked' },
    mutationFn: (id: string) => api.delete<void>(`/admin/invites/${id}`),
    onSuccess: (_, id) =>
      queryClient.setQueryData<AdminInvite[]>(queryKeys.adminInvites, (invites) =>
        invites?.filter((invite) => invite.id !== id),
      ),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.adminInvites }),
  });
}

/** Whether a link is valid. A POST, so that the token does not get into the address of a request. */
export function useAdminInvitePreviewQuery(token: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.adminInvite(token),
    queryFn: () => api.post<AdminInvitePreview>('/admin-invites/preview', { token }),
    retry: false,
    gcTime: 0,
    // Stays on the page when a session ends, because it belongs to no account.
    meta: { is_public: true },
  });
}

export function useAcceptAdminInviteMutation() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'admin_joined', ...INVITE_NOT_VALID },
    mutationFn: (token: string) => api.post<void>('/admin-invites/accept', { token }),
    onSuccess: () => {
      // At once, because the panel opens next and asks for the right.
      queryClient.setQueryData<User>(queryKeys.me, (me) => me && { ...me, is_admin: true });
      void queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
  });
}
