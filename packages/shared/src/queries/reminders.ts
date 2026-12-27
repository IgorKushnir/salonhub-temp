import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReminderPageChannel, SaveReminderSettingsInput } from '../schemas/reminder';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

/** What the visit reminders page holds for a business. */
export interface ReminderSettingsView {
  offsets: number[];
  channels: ReminderPageChannel[];
  copy_to_roles: SaveReminderSettingsInput['copy_to_roles'];
}

/** The saved reminder settings of a business. */
export function useReminderSettingsQuery(business_id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.reminderSettings(business_id),
    queryFn: () => api.get<ReminderSettingsView>(`/businesses/${business_id}/reminder-settings`),
  });
}

/** The channels the platform can send right now; the others are shown as unavailable. */
export function useReminderChannelsQuery(business_id: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.reminderChannels(business_id),
    queryFn: () => api.get<ReminderPageChannel[]>(`/businesses/${business_id}/reminder-channels`),
  });
}

/** Replaces the whole reminder settings; the answer is what was saved. */
export function useSaveReminderSettingsMutation(business_id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveReminderSettingsInput) =>
      api.put<ReminderSettingsView>(`/businesses/${business_id}/reminder-settings`, input),
    onSuccess: (saved) => {
      queryClient.setQueryData(queryKeys.reminderSettings(business_id), saved);
    },
  });
}
