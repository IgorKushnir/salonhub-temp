import {
  BusinessItemParamsSchema,
  BusinessParamsSchema,
  IdParamsSchema,
  SlugParamsSchema,
} from '@salonhub/shared';
import { createZodDto } from '../zod';

export class IdParamsDto extends createZodDto(IdParamsSchema) {}
export class SlugParamsDto extends createZodDto(SlugParamsSchema) {}
export class BusinessParamsDto extends createZodDto(BusinessParamsSchema) {}
export class BusinessItemParamsDto extends createZodDto(BusinessItemParamsSchema) {}
