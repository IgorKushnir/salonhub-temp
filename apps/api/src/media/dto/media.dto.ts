import {
  BusinessImageQuerySchema,
  CreateMediaSchema,
  MediaSchema,
  PublicImageSchema,
  UpdateMediaSchema,
  UploadBusinessImageSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateMediaDto extends createZodDto(CreateMediaSchema) {}
export class UpdateMediaDto extends createZodDto(UpdateMediaSchema) {}
export class BusinessImageQueryDto extends createZodDto(BusinessImageQuerySchema) {}
export class UploadBusinessImageDto extends createZodDto(UploadBusinessImageSchema) {}

// Responses
export class MediaDto extends createZodDto(MediaSchema) {}
export class PublicImageDto extends createZodDto(PublicImageSchema) {}
