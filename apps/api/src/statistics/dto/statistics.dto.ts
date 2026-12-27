import { StatisticsQuerySchema, StatisticsSchema } from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class StatisticsQueryDto extends createZodDto(StatisticsQuerySchema) {}

// Responses
export class StatisticsDto extends createZodDto(StatisticsSchema) {}
