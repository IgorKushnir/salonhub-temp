import { FavoriteQuerySchema, FavoriteSchema, FavoriteStateSchema } from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class FavoriteQueryDto extends createZodDto(FavoriteQuerySchema) {}

// Responses
export class FavoriteDto extends createZodDto(FavoriteSchema) {}
export class FavoriteStateDto extends createZodDto(FavoriteStateSchema) {}
