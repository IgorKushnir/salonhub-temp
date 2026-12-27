import { useMutation, useQuery } from '@tanstack/react-query';
import type {
  CreateProcedureInput,
  StaffProcedure,
  UpdateProcedureInput,
} from '../schemas/procedure';
import { useApi } from './api-provider';
import { queryKeys } from './keys';
import { FRESH, useStaffCache } from './staff-cache';

/** All procedures of a business in every status, for the people who work in it. */
export function useProceduresQuery(business_id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.procedures(business_id),
    queryFn: () => api.get<StaffProcedure[]>(`/businesses/${business_id}/procedures`),
  });
}

export function useProcedureQuery(business_id: string, id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.procedure(business_id, id),
    queryFn: () => api.get<StaffProcedure>(`/businesses/${business_id}/procedures/${id}`),
    ...FRESH,
  });
}

export function useCreateProcedureMutation(business_id: string) {
  const api = useApi();
  const cache = useStaffCache<StaffProcedure>('procedures', business_id);
  return useMutation({
    meta: { success: 'procedure_created' },
    mutationFn: (input: CreateProcedureInput) =>
      api.post<StaffProcedure>(`/businesses/${business_id}/procedures`, input),
    onSuccess: cache.created,
  });
}

export function useUpdateProcedureMutation(business_id: string, id: string) {
  const api = useApi();
  const cache = useStaffCache<StaffProcedure>('procedures', business_id);
  return useMutation({
    mutationFn: (input: UpdateProcedureInput) =>
      api.patch<StaffProcedure>(`/businesses/${business_id}/procedures/${id}`, input),
    onSuccess: cache.saved,
  });
}

export function useDeleteProcedureMutation(business_id: string, id: string) {
  const api = useApi();
  const cache = useStaffCache<StaffProcedure>('procedures', business_id);
  return useMutation({
    meta: { success: 'procedure_deleted' },
    mutationFn: () => api.delete<void>(`/businesses/${business_id}/procedures/${id}`),
    onSuccess: () => cache.deleted(id),
  });
}
