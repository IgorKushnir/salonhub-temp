import {
  BusinessQuerySchema,
  BusinessSchema,
  CreateBusinessSchema,
  CreateModerationEventSchema,
  ModerationEventSchema,
  OwnedBusinessDetailsSchema,
  OwnedBusinessQuerySchema,
  PublicBusinessDetailsSchema,
  PublicBusinessSchema,
  SetWorkingHoursSchema,
  UpdateBusinessSchema,
  WorkingBusinessSchema,
  WorkingHourSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateBusinessDto extends createZodDto(CreateBusinessSchema) {}
export class UpdateBusinessDto extends createZodDto(UpdateBusinessSchema) {}
export class BusinessQueryDto extends createZodDto(BusinessQuerySchema) {}
export class OwnedBusinessQueryDto extends createZodDto(OwnedBusinessQuerySchema) {}
export class SetWorkingHoursDto extends createZodDto(SetWorkingHoursSchema) {}
export class CreateModerationEventDto extends createZodDto(CreateModerationEventSchema) {}

// Responses
export class BusinessDto extends createZodDto(BusinessSchema) {}
export class OwnedBusinessDetailsDto extends createZodDto(OwnedBusinessDetailsSchema) {}
export class PublicBusinessDto extends createZodDto(PublicBusinessSchema) {}
export class PublicBusinessDetailsDto extends createZodDto(PublicBusinessDetailsSchema) {}
export class WorkingBusinessDto extends createZodDto(WorkingBusinessSchema) {}
export class WorkingHourDto extends createZodDto(WorkingHourSchema) {}
export class ModerationEventDto extends createZodDto(ModerationEventSchema) {}
