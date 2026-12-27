import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api';
import type { ClientAppointment, CreateOnlineAppointmentInput } from '../schemas/appointment';
import type {
  CreateGuestAppointmentInput,
  FreeDay,
  FreeTimesQueryInput,
  RequestBookingCodeInput,
} from '../schemas/booking';
import { useApi } from './api-provider';
import { queryKeys } from './keys';
import type { ErrorToastOptions } from './toast';

/** The procedure whose booking page is open. */
export interface BookedProcedure {
  slug: string;
  procedure_id: string;
}

export interface FreeTimesOptions {
  /** Loads again when the client returns to the page. */
  is_live: boolean;
}

/**
 * Free start times by local date. Anybody can take one at any moment, so they are never fresh. The
 * times of one employee or period never stand in for those of another. Nothing is asked for `null`.
 */
export function useFreeTimesQuery(
  { slug, procedure_id }: BookedProcedure,
  query: FreeTimesQueryInput | null,
  { is_live }: FreeTimesOptions,
) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.freeTimesOf(slug, procedure_id, query ?? {}),
    queryFn: () =>
      api.get<FreeDay[]>(
        `/businesses/by-slug/${encodeURIComponent(slug)}/procedures/${procedure_id}/free-times`,
        { params: query },
      ),
    enabled: query !== null,
    staleTime: 0,
    refetchOnWindowFocus: is_live,
    refetchOnReconnect: is_live,
    meta: { is_public: true },
  });
}

/** Codes of an answer that means: somebody else has this time now. */
const TAKEN: (string | null)[] = ['TIME_NOT_AVAILABLE', 'OVERLAP_CONFLICT'];
export const isTimeTaken = (error: unknown) =>
  error instanceof ApiError && error.status === 409 && TAKEN.includes(error.code);

/**
 * After a refusal the free times load again. Without an answer they do not: the visit may exist,
 * and its time would seem to be taken by somebody else. The same request then returns this visit.
 */
const afterFailure =
  (queryClient: QueryClient, { slug, procedure_id }: BookedProcedure) =>
  (error: Error) => {
    if (!isTimeTaken(error)) return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.freeTimes(slug, procedure_id) });
  };

/** Books for the signed-in user. */
export function useBookMutation(procedure: BookedProcedure, options?: ErrorToastOptions) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'booked', ...options },
    mutationFn: (input: CreateOnlineAppointmentInput) =>
      api.post<ClientAppointment>('/bookings', input),
    onError: afterFailure(queryClient, procedure),
  });
}

/** Sends a code to the phone of somebody without an account. */
export function useGuestCodeMutation() {
  const api = useApi();
  return useMutation({
    meta: { success: 'code_sent', silentCodes: ['CODE_ALREADY_SENT'] },
    mutationFn: (input: RequestBookingCodeInput) => api.post<void>('/bookings/guest/code', input),
  });
}

/** Books with a phone confirmed by a code. */
export function useGuestBookMutation(procedure: BookedProcedure) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    meta: { success: 'booked', fieldCodes: ['CODE_WRONG', 'CODE_EXPIRED'] },
    mutationFn: (input: CreateGuestAppointmentInput) =>
      api.post<ClientAppointment>('/bookings/guest', input),
    onError: afterFailure(queryClient, procedure),
  });
}
