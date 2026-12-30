import type { ReminderPageChannel } from '@salonhub/shared';
import type { ReminderSettings } from '../../database/entities';

/** What the visit reminders page holds. */
export interface ReminderSettingsView {
  offsets: number[];
  channels: ReminderPageChannel[];
  copy_to_roles: ReminderSettings['copy_to_roles'];
}
