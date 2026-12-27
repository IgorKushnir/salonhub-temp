import {
  keepPreviousData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  AppointmentQueryInput,
  AppointmentStatus,
  BusyTime,
  CalendarQueryInput,
  CreateManualAppointmentInput,
  StaffAppointment,
  UpdateAppointmentInput,
} from '../schemas/appointment';
import type { Paginated } from '../types';
import { useApi } from './api-provider';
import { queryKeys } from './keys';
import type { ErrorToastOptions, ToastMeta } from './toast';
import { PAGES } from './pages';
import { FRESH } from './staff-cache';

export type AppointmentFilters = Omit<AppointmentQueryInput, 'page' | 'page_size'>;

/** Visits that match the filters. While new filters load, the previous result stays. */
export function useAppointmentsQuery(business_id: string, filters: AppointmentFilters) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: queryKeys.appointmentList(business_id, filters),
    queryFn: ({ pageParam: page }) =>
      api.get<Paginated<StaffAppointment>>(`/businesses/${business_id}/appointments`, {
        params: { ...filters, page },
      }),
    ...PAGES,
    placeholderData: keepPreviousData,
  });
}

export const CALENDAR_REFRESH_MS = 5 * 60_000;

/**
 * All visits of up to seven dates, for the calendar. It stays open all day while others change
 * visits, so it loads them again by itself and whenever the user returns to the page. The visits of
 * one period never stand in for those of another.
 */
export function useCalendarQuery(business_id: string, query: CalendarQueryInput) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.calendar(business_id, query),
    queryFn: () =>
      api.get<StaffAppointment[]>(`/businesses/${business_id}/appointments/calendar`, {
        params: query,
      }),
    // Also after a short visit to another page or period.
    staleTime: 0,
    refetchInterval: CALENDAR_REFRESH_MS,
    refetchOnWindowFocus: 'always',
  });
}

export function useAppointmentQuery(business_id: string, id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.appointment(business_id, id),
    queryFn: () => api.get<StaffAppointment>(`/businesses/${business_id}/appointments/${id}`),
    ...FRESH,
  });
}

/** When an employee is busy on any of the dates. Nothing is asked without an employee. */
export function useBusyTimesQuery(business_id: string, employee_id: string, dates: string[]) {
  const api = useApi();
  return useQueries({
    queries: (employee_id ? dates : []).map((date) => ({
      queryKey: queryKeys.busyTimesOf(business_id, employee_id, date),
      queryFn: () =>
        api.get<BusyTime[]>(`/businesses/${business_id}/employees/${employee_id}/busy-times`, {
          params: { date },
        }),
      ...FRESH,
    })),
    combine: (results) => ({
      data: results.every(({ data }) => data) ? results.flatMap(({ data }) => data!) : undefined,
      isError: results.some(({ isError }) => isError),
      refetch: () => results.forEach((result) => void result.refetch()),
    }),
  });
}

/** The numbers and the latest visit of a client depend on the visits as well. */
export function visitsChanged(queryClient: QueryClient, business_id: string) {
  for (const queryKey of [
    queryKeys.appointments(business_id),
    queryKeys.busyTimes(business_id),
    queryKeys.clients(business_id),
  ]) {
    void queryClient.invalidateQueries({ queryKey });
  }
}

/**
 * Loads everything again also after a refusal: it usually means that somebody else has changed the
 * visit or taken the time.
 */
function useVisitMutation<T>(
  business_id: string,
  save: (input: T) => Promise<StaffAppointment>,
  meta: ToastMeta,
) {
  const queryClient = useQueryClient();
  return useMutation({
    meta,
    mutationFn: save,
    onSuccess: (saved) =>
      void queryClient.setQueryData(queryKeys.appointment(business_id, saved.id), saved),
    onError: () => {
      // The employee or the procedure may be gone.
      for (const kind of ['employees', 'procedures'] as const) {
        void queryClient.invalidateQueries({ queryKey: queryKeys[kind](business_id), exact: true });
      }
    },
    onSettled: () => visitsChanged(queryClient, business_id),
  });
}

export function useCreateAppointmentMutation(business_id: string) {
  const api = useApi();
  return useVisitMutation(
    business_id,
    (input: CreateManualAppointmentInput) =>
      api.post<StaffAppointment>(`/businesses/${business_id}/appointments`, input),
    { success: 'visit_created' },
  );
}

export function useUpdateAppointmentMutation(business_id: string, id: string) {
  const api = useApi();
  return useVisitMutation(
    business_id,
    (input: UpdateAppointmentInput) =>
      api.patch<StaffAppointment>(`/businesses/${business_id}/appointments/${id}`, input),
    { success: 'visit_saved' },
  );
}

/** For any visit of a list, so it takes the id with the status. */
export function useUpdateAppointmentStatusMutation(
  business_id: string,
  options?: ErrorToastOptions,
) {
  const api = useApi();
  return useVisitMutation(
    business_id,
    ({ id, status }: { id: string; status: AppointmentStatus }) =>
      api.patch<StaffAppointment>(`/businesses/${business_id}/appointments/${id}/status`, {
        status,
      }),
    {
      success: (_, variables) => {
        const { status } = variables as { status: AppointmentStatus };
        if (status === 'CANCELLED') return 'visit_cancelled';
        return status === 'NO_SHOW' ? 'visit_no_show' : 'visit_completed';
      },
      ...options,
    },
  );
}
