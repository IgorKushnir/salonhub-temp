import { z } from 'zod';
import { DateTimeSchema, PaginationSchema, UuidSchema } from './common';

export const FavoriteSchema = z.object({
  user_id: UuidSchema,
  business_id: UuidSchema,
  created_at: DateTimeSchema,
});
export type Favorite = z.infer<typeof FavoriteSchema>;

/** Whether the signed-in user has saved a business. */
export const FavoriteStateSchema = z.object({ is_favorite: z.boolean() });
export type FavoriteState = z.infer<typeof FavoriteStateSchema>;

export const FavoriteQuerySchema = PaginationSchema;
export type FavoriteQuery = z.infer<typeof FavoriteQuerySchema>;
