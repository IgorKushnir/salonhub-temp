import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AuthResult, ProviderLoginInput } from '../schemas/identity';
import type { LoginInput } from '../schemas/login';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

/** A sign-in request; its answer already has the profile. Storing the tokens is up to the app. */
export function useSignInMutation<Input>(url: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) => api.post<AuthResult>(url, input),
    onSuccess: ({ user }) => queryClient.setQueryData(queryKeys.me, user),
  });
}

export const useLoginMutation = () => useSignInMutation<LoginInput>('/auth/login');

export const useProviderLoginMutation = () =>
  useSignInMutation<ProviderLoginInput>('/auth/provider');

export function useLogoutMutation() {
  const api = useApi();
  return useMutation({ mutationFn: () => api.post<void>('/auth/logout') });
}
