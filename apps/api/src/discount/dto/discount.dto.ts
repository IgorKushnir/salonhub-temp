import { DiscountSchema, SaveDiscountsSchema } from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class SaveDiscountsDto extends createZodDto(SaveDiscountsSchema) {}

// Responses
export class DiscountDto extends createZodDto(DiscountSchema) {}
