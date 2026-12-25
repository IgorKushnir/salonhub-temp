import { z } from 'zod';
import { DateTimeSchema, PaginationSchema, UuidSchema } from './common';

export const FavoriteSchema = z.object({
  user_id: UuidSchema,
  business_id: UuidSchema,
  created_at: DateTimeSchema,
});
export type Favorite = z.infer<typeof FavoriteSchema>;

export const CreateFavoriteSchema = z.strictObject({ business_id: UuidSchema });
export type CreateFavoriteInput = z.input<typeof CreateFavoriteSchema>;

export const FavoriteQuerySchema = PaginationSchema;
export type FavoriteQuery = z.infer<typeof FavoriteQuerySchema>;
