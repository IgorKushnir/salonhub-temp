import type { EmployeeRole } from '../schemas/employee';
import type {
  NotificationChannel,
  ReminderPageChannel,
  SaveReminderSettingsInput,
} from '../schemas/reminder';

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

export const REMINDER_UNITS = ['MINUTES', 'HOURS', 'DAYS'] as const;
export type ReminderUnit = (typeof REMINDER_UNITS)[number];

const MINUTES_PER_UNIT: Record<ReminderUnit, number> = { MINUTES: 1, HOURS: 60, DAYS: 1440 };

/** A reminder typed as an amount and a unit, in minutes before the visit. */
export function offsetToMinutes(amount: number, unit: ReminderUnit): number {
  return amount * MINUTES_PER_UNIT[unit];
}

/** The largest unit that gives a whole amount, so that 1440 minutes shows as 1 day. */
export function minutesToOffset(minutes: number): { amount: number; unit: ReminderUnit } {
  const unit = (['DAYS', 'HOURS'] as const).find((u) => minutes % MINUTES_PER_UNIT[u] === 0);
  return unit
    ? { amount: minutes / MINUTES_PER_UNIT[unit], unit }
    : { amount: minutes, unit: 'MINUTES' };
}

/** The page's form as the API takes it: every reminder in minutes. */
export function reminderFormToSettings(form: {
  reminders: ReminderRow[];
  channels: ReminderPageChannel[];
  copy_to_roles: EmployeeRole[];
}): SaveReminderSettingsInput {
  return {
    offsets: form.reminders.map((row) => offsetToMinutes(row.amount, row.unit)),
    channels: form.channels,
    copy_to_roles: form.copy_to_roles,
  };
}

interface ReminderRow {
  amount: number;
  unit: ReminderUnit;
}
