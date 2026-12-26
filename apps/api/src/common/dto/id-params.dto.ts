import { IdParamsSchema } from '@salonhub/shared';
import { createZodDto } from '../zod';

export class IdParamsDto extends createZodDto(IdParamsSchema) {}
