import { useMutation, useQuery } from '@tanstack/react-query';
import type { CreateEmployeeInput, StaffEmployee, UpdateEmployeeInput } from '../schemas/employee';
import { useApi } from './api-provider';
import { queryKeys } from './keys';
import type { ErrorToastOptions } from './toast';
import { FRESH, useStaffCache } from './staff-cache';

/** All employees of a business in every status, for the people who work in it. */
export function useEmployeesQuery(business_id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.employees(business_id),
    queryFn: () => api.get<StaffEmployee[]>(`/businesses/${business_id}/employees`),
  });
}

export function useEmployeeQuery(business_id: string, id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.employee(business_id, id),
    queryFn: () => api.get<StaffEmployee>(`/businesses/${business_id}/employees/${id}`),
    ...FRESH,
  });
}

export function useCreateEmployeeMutation(business_id: string, options?: ErrorToastOptions) {
  const api = useApi();
  const cache = useStaffCache<StaffEmployee>('employees', business_id);
  return useMutation({
    meta: { success: 'employee_created', ...options },
    mutationFn: (input: CreateEmployeeInput) =>
      api.post<StaffEmployee>(`/businesses/${business_id}/employees`, input),
    onSuccess: cache.created,
  });
}

export function useUpdateEmployeeMutation(
  business_id: string,
  id: string,
  options?: ErrorToastOptions,
) {
  const api = useApi();
  const cache = useStaffCache<StaffEmployee>('employees', business_id);
  return useMutation({
    meta: { ...options },
    mutationFn: (input: UpdateEmployeeInput) =>
      api.patch<StaffEmployee>(`/businesses/${business_id}/employees/${id}`, input),
    onSuccess: cache.saved,
  });
}

export function useDeleteEmployeeMutation(
  business_id: string,
  id: string,
  options?: ErrorToastOptions,
) {
  const api = useApi();
  const cache = useStaffCache<StaffEmployee>('employees', business_id);
  return useMutation({
    meta: { success: 'employee_deleted', ...options },
    mutationFn: () => api.delete<void>(`/businesses/${business_id}/employees/${id}`),
    onSuccess: () => cache.deleted(id),
  });
}
