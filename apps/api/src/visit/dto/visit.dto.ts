import { ClientVisitSchema, VisitQuerySchema } from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

export class VisitQueryDto extends createZodDto(VisitQuerySchema) {}
export class ClientVisitDto extends createZodDto(ClientVisitSchema) {}
