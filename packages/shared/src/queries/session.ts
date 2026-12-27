import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AuthResult, ProviderLoginInput } from '../schemas/identity';
import type { LoginInput } from '../schemas/login';
import { useApi } from './api-provider';
import { queryKeys } from './keys';
import type { ToastMeta } from './toast';

/** A sign-in request; its answer already has the profile. Storing the tokens is up to the app. */
export function useSignInMutation<Input>(url: string, meta: ToastMeta) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta,
    mutationFn: (input: Input) => api.post<AuthResult>(url, input),
    onSuccess: ({ user }) => queryClient.setQueryData(queryKeys.me, user),
  });
}

export const useLoginMutation = () =>
  useSignInMutation<LoginInput>('/auth/login', { success: false });

export const useProviderLoginMutation = () =>
  useSignInMutation<ProviderLoginInput>('/auth/provider', {
    success: false,
    // The app asks for the password then.
    silentCodes: ['ACCOUNT_LINK_REQUIRED'],
  });

export function useLogoutMutation() {
  const api = useApi();
  return useMutation({
    meta: { success: 'signed_out' },
    mutationFn: () => api.post<void>('/auth/logout'),
  });
}
