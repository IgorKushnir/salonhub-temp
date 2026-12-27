import { SaveReminderSettingsSchema } from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class SaveReminderSettingsDto extends createZodDto(SaveReminderSettingsSchema) {}
