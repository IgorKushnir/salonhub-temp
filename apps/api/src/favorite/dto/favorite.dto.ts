import { CreateFavoriteSchema, FavoriteQuerySchema, FavoriteSchema } from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateFavoriteDto extends createZodDto(CreateFavoriteSchema) {}
export class FavoriteQueryDto extends createZodDto(FavoriteQuerySchema) {}

// Responses
export class FavoriteDto extends createZodDto(FavoriteSchema) {}
