import { CreateMediaSchema, MediaSchema, UpdateMediaSchema } from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateMediaDto extends createZodDto(CreateMediaSchema) {}
export class UpdateMediaDto extends createZodDto(UpdateMediaSchema) {}

// Responses
export class MediaDto extends createZodDto(MediaSchema) {}
