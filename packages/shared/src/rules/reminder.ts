import type { NotificationChannel } from '../schemas/reminder';

export const NOTIFICATION_MAX_ATTEMPTS = 3;

export interface PlannedReminder {
  offset: number;
  channel: NotificationChannel;
  planned_at: Date;
}

/** One reminder per offset and channel; offsets already in the past are skipped. */
export function planReminders(
  appointment: { starts_at: Date },
  settings: { offsets: number[]; channels: NotificationChannel[] },
  now: Date,
): PlannedReminder[] {
  return settings.offsets.flatMap((offset) => {
    const planned_at = new Date(appointment.starts_at.getTime() - offset * 60_000);
    if (planned_at <= now) return [];
    return settings.channels.map((channel) => ({ offset, channel, planned_at }));
  });
}
