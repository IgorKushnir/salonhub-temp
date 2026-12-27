import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RegisterUserInput, UpdateUserInput, User } from '../schemas/identity';
import { useApi } from './api-provider';
import { queryKeys } from './keys';
import { useSignInMutation } from './session';

/** The signed-in user's own profile. */
export function useMeQuery() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.me, queryFn: () => api.get<User>('/users/me') });
}

/** Creates an account and signs in. */
export const useRegisterMutation = () =>
  useSignInMutation<RegisterUserInput>('/users', {
    success: 'registered',
    fieldCodes: ['EMAIL_TAKEN', 'PHONE_TAKEN'],
  });

export function useUpdateMeMutation() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateUserInput) => api.patch<User>('/users/me', input),
    onSuccess: (user) => queryClient.setQueryData(queryKeys.me, user),
  });
}

export function useDeleteMeMutation() {
  const api = useApi();
  return useMutation({
    meta: { success: 'account_deleted' },
    mutationFn: () => api.delete<void>('/users/me'),
  });
}
