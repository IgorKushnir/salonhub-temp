import { BusinessItemParamsSchema, BusinessParamsSchema, IdParamsSchema } from '@salonhub/shared';
import { createZodDto } from '../zod';

export class IdParamsDto extends createZodDto(IdParamsSchema) {}
export class BusinessParamsDto extends createZodDto(BusinessParamsSchema) {}
export class BusinessItemParamsDto extends createZodDto(BusinessItemParamsSchema) {}
