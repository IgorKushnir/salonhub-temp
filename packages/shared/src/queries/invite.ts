import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmployeeInviteSchema,
  type AcceptedInvite,
  type CreatedInvite,
  type EmployeeInvite,
  type InvitePreview,
  type StaffEmployee,
} from '../schemas/employee';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

/** Shows a change of the invite at the employee, and loads both again. */
function useInviteCache(business_id: string, employee_id: string) {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.employee(business_id, employee_id);
  const reload = () => {
    void queryClient.invalidateQueries({ queryKey });
    void queryClient.invalidateQueries({ queryKey: queryKeys.employees(business_id), exact: true });
  };
  return {
    reload,
    change: (update: (invite: EmployeeInvite | null) => EmployeeInvite | null) => {
      queryClient.setQueryData<StaffEmployee>(
        queryKey,
        (employee) => employee && { ...employee, invite: update(employee.invite) },
      );
      reload();
    },
  };
}

/** The answer has the token of the link. It exists only there: the cached employee is without it. */
export function useCreateInviteMutation(business_id: string, employee_id: string) {
  const api = useApi();
  const cache = useInviteCache(business_id, employee_id);
  return useMutation({
    meta: { success: 'invite_created' },
    mutationFn: () =>
      api.post<CreatedInvite>(`/businesses/${business_id}/employees/${employee_id}/invite`),
    onSuccess: (created) => cache.change(() => EmployeeInviteSchema.parse(created)),
    // For example, the person has joined in the meantime.
    onError: cache.reload,
  });
}

export function useRevokeInviteMutation(business_id: string, employee_id: string) {
  const api = useApi();
  const cache = useInviteCache(business_id, employee_id);
  return useMutation({
    meta: { success: 'invite_revoked' },
    mutationFn: () =>
      api.delete<void>(`/businesses/${business_id}/employees/${employee_id}/invite`),
    onSuccess: () => cache.change((invite) => invite && { ...invite, status: 'REVOKED' }),
    onError: cache.reload,
  });
}

/** A link that cannot be used is told by the page itself. */
export const INVITE_NOT_VALID = {
  silentCodes: ['INVITE_NOT_VALID'],
  silentStatuses: [400, 404],
} as const;

/** What is behind a link. A POST, so that the token does not get into the address of a request. */
export function useInvitePreviewQuery(token: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.invite(token),
    queryFn: () => api.post<InvitePreview>('/invites/preview', { token }),
    retry: false,
    gcTime: 0,
    // Stays on the page when a session ends, because it belongs to no account.
    meta: { is_public: true },
  });
}

export function useAcceptInviteMutation() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'joined', ...INVITE_NOT_VALID },
    mutationFn: (token: string) => api.post<AcceptedInvite>('/invites/accept', { token }),
    onSuccess: ({ business_id }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBusinesses });
      void queryClient.invalidateQueries({ queryKey: queryKeys.workingBusinesses });
      // It may have answered 404 before.
      void queryClient.invalidateQueries({ queryKey: queryKeys.business(business_id) });
    },
  });
}
