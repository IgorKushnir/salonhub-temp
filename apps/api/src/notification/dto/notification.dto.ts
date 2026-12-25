import {
  NotificationSchema,
  ReminderSettingsSchema,
  UpdateReminderSettingsSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class UpdateReminderSettingsDto extends createZodDto(UpdateReminderSettingsSchema) {}

// Responses
export class ReminderSettingsDto extends createZodDto(ReminderSettingsSchema) {}
export class NotificationDto extends createZodDto(NotificationSchema) {}
