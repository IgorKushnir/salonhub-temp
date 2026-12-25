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
