import { z } from 'zod';
import { DateTimeSchema, LocaleSchema, UuidSchema } from './common';
import { EmployeeRoleSchema } from './employee';

export const NOTIFICATION_CHANNELS = ['PUSH', 'SMS', 'EMAIL'] as const;
export const NotificationChannelSchema = z.enum(NOTIFICATION_CHANNELS);
export type NotificationChannel = z.infer<typeof NotificationChannelSchema>;

export const NOTIFICATION_STATUSES = ['PENDING', 'SENT', 'FAILED', 'CANCELLED'] as const;
export const NotificationStatusSchema = z.enum(NOTIFICATION_STATUSES);
export type NotificationStatus = z.infer<typeof NotificationStatusSchema>;

export const NOTIFICATION_TEMPLATES = [
  'appointment_reminder',
  'staff_appointment_created',
  'staff_appointment_cancelled',
] as const;
export const NotificationTemplateSchema = z.enum(NOTIFICATION_TEMPLATES);
export type NotificationTemplate = z.infer<typeof NotificationTemplateSchema>;

/** 7 days. */
export const MAX_REMINDER_OFFSET_MIN = 10_080;

const unique = <T extends z.ZodType>(item: T) =>
  z.array(item).superRefine((items, ctx) => {
    items.forEach((value, index) => {
      if (items.indexOf(value) !== index) {
        ctx.addIssue({ code: 'custom', path: [index], message: 'Duplicate value' });
      }
    });
  });

const settings = {
  /** Minutes before the appointment starts. */
  offsets: unique(z.int().positive().max(MAX_REMINDER_OFFSET_MIN)),
  channels: unique(NotificationChannelSchema),
  copy_to_roles: unique(EmployeeRoleSchema),
};

export const ReminderSettingsSchema = z.object({ business_id: UuidSchema, ...settings });
export type ReminderSettings = z.infer<typeof ReminderSettingsSchema>;

export const UpdateReminderSettingsSchema = z.strictObject(settings).partial();
export type UpdateReminderSettingsInput = z.input<typeof UpdateReminderSettingsSchema>;

export const NotificationSchema = z
  .object({
    id: UuidSchema,
    appointment_id: UuidSchema.nullable(),
    /** The account the message goes to, if there is one. */
    recipient_user_id: UuidSchema.nullable(),
    /** Phone or email the message goes to; not used for `PUSH`. */
    recipient_contact: z.string().min(1).max(254).nullable(),
    locale: LocaleSchema,
    channel: NotificationChannelSchema,
    template: NotificationTemplateSchema,
    payload: z.record(z.string(), z.string()),
    status: NotificationStatusSchema,
    planned_at: DateTimeSchema,
    sent_at: DateTimeSchema.nullable(),
    attempts: z.int().min(0),
    error: z.string().nullable(),
    created_at: DateTimeSchema,
  })
  .superRefine((notification, ctx) => {
    if (!notification.recipient_user_id && !notification.recipient_contact) {
      ctx.addIssue({
        code: 'custom',
        path: ['recipient_contact'],
        message: 'A user or a contact is required',
      });
    }
  });
export type Notification = z.infer<typeof NotificationSchema>;

/** Reminders a visit can have on the visit reminders page. */
export const MAX_REMINDERS = 3;
/** Channels the visit reminders page offers. `PUSH` is kept in the data but not offered here. */
export const REMINDER_PAGE_CHANNELS = ['EMAIL', 'SMS'] as const;
export const ReminderPageChannelSchema = z.enum(REMINDER_PAGE_CHANNELS);
export type ReminderPageChannel = z.infer<typeof ReminderPageChannelSchema>;

/** Same-length lists must not repeat a value. */
const noRepeats = (items: unknown[], ctx: z.RefinementCtx) => {
  items.forEach((value, index) => {
    if (items.indexOf(value) !== index) {
      ctx.addIssue({ code: 'custom', path: [index], message: 'Duplicate value' });
    }
  });
};

/**
 * The whole visit reminders page, saved at once. An empty `offsets` list means that reminders are
 * switched off. Which channels can be on depends on the providers the platform has, so the API
 * checks that too.
 */
export const SaveReminderSettingsSchema = z.strictObject({
  offsets: z
    .array(z.int().positive().max(MAX_REMINDER_OFFSET_MIN))
    .max(MAX_REMINDERS)
    .superRefine(noRepeats),
  channels: z.array(ReminderPageChannelSchema).superRefine(noRepeats),
  copy_to_roles: z.array(EmployeeRoleSchema).superRefine(noRepeats),
});
export type SaveReminderSettingsInput = z.infer<typeof SaveReminderSettingsSchema>;

/** Channels that the platform can send right now. */
export const ReminderChannelsSchema = z.array(ReminderPageChannelSchema);

/** A reminder as the page edits it: an amount and a unit. */
export const ReminderRowSchema = z.object({
  amount: z.int().min(1, 'Enter a whole number of at least 1'),
  unit: z.enum(['MINUTES', 'HOURS', 'DAYS']),
});

/**
 * The page's form. Each reminder is checked in minutes, so that "1 day" and "24 hours" count as
 * the same time. A switched-on reminder needs at least one channel.
 */
export const ReminderFormSchema = z
  .object({
    reminders: z.array(ReminderRowSchema).max(MAX_REMINDERS),
    channels: z.array(ReminderPageChannelSchema).superRefine(noRepeats),
    copy_to_roles: z.array(EmployeeRoleSchema).superRefine(noRepeats),
  })
  .superRefine((form, ctx) => {
    const seen = new Set<number>();
    form.reminders.forEach((row, index) => {
      const minutes =
        row.unit === 'DAYS'
          ? row.amount * 1440
          : row.unit === 'HOURS'
            ? row.amount * 60
            : row.amount;
      if (minutes > MAX_REMINDER_OFFSET_MIN) {
        ctx.addIssue({ code: 'custom', path: ['reminders', index, 'amount'], message: 'TOO_LONG' });
      } else if (seen.has(minutes)) {
        ctx.addIssue({
          code: 'custom',
          path: ['reminders', index, 'amount'],
          message: 'DUPLICATE',
        });
      }
      seen.add(minutes);
    });
    if (form.reminders.length > 0 && form.channels.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['channels'], message: 'CHANNEL_REQUIRED' });
    }
  });
export type ReminderFormInput = z.input<typeof ReminderFormSchema>;
export type ReminderFormOutput = z.output<typeof ReminderFormSchema>;
