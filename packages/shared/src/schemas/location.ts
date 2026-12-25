import { z } from 'zod';
import {
  GeoPointSchema,
  LocalizedNameSchema,
  PaginationSchema,
  SlugSchema,
  textSchema,
  UuidSchema,
} from './common';

const city = { slug: SlugSchema, name: LocalizedNameSchema, is_active: z.boolean() };

export const CitySchema = z.object({ id: UuidSchema, ...city });
export type City = z.infer<typeof CitySchema>;
export const CreateCitySchema = z.strictObject({
  ...city,
  is_active: city.is_active.default(true),
});
export type CreateCityInput = z.input<typeof CreateCitySchema>;
export const UpdateCitySchema = z.strictObject(city).partial();
export type UpdateCityInput = z.input<typeof UpdateCitySchema>;

const district = { slug: SlugSchema, name: LocalizedNameSchema };

export const DistrictSchema = z.object({ id: UuidSchema, city_id: UuidSchema, ...district });
export type District = z.infer<typeof DistrictSchema>;
export const CreateDistrictSchema = z.strictObject({ city_id: UuidSchema, ...district });
export type CreateDistrictInput = z.input<typeof CreateDistrictSchema>;
export const UpdateDistrictSchema = z.strictObject(district).partial();
export type UpdateDistrictInput = z.input<typeof UpdateDistrictSchema>;

const location = {
  address: textSchema(300),
  city_id: UuidSchema,
  geo: GeoPointSchema,
};
const PlaceIdSchema = textSchema(300);
const DirectionsNoteSchema = textSchema(500);

export const LocationSchema = z.object({
  id: UuidSchema,
  business_id: UuidSchema,
  ...location,
  place_id: PlaceIdSchema.nullable(),
  district_id: UuidSchema.nullable(),
  directions_note: DirectionsNoteSchema.nullable(),
});
export type Location = z.infer<typeof LocationSchema>;

export const CreateLocationSchema = z.strictObject({
  business_id: UuidSchema,
  ...location,
  place_id: PlaceIdSchema.optional(),
  district_id: UuidSchema.optional(),
  directions_note: DirectionsNoteSchema.optional(),
});
export type CreateLocationInput = z.input<typeof CreateLocationSchema>;

export const UpdateLocationSchema = z
  .strictObject({
    ...location,
    place_id: PlaceIdSchema.nullable(),
    district_id: UuidSchema.nullable(),
    directions_note: DirectionsNoteSchema.nullable(),
  })
  .partial()
  .superRefine((update, ctx) => {
    if (update.city_id !== undefined && update.district_id === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['district_id'],
        message: 'Changing the city requires a district of that city, or null',
      });
    }
  });
export type UpdateLocationInput = z.input<typeof UpdateLocationSchema>;

/**
 * Cross-checks a chosen city against the chosen district's own city. Ids alone cannot prove this,
 * so callers pass the loaded district. The database enforces the same rule with a foreign key.
 */
export const LocationPlacementSchema = z
  .object({
    city_id: UuidSchema,
    district: z.object({ id: UuidSchema, city_id: UuidSchema }).nullable(),
  })
  .superRefine((placement, ctx) => {
    if (placement.district && placement.district.city_id !== placement.city_id) {
      ctx.addIssue({
        code: 'custom',
        path: ['district'],
        message: 'District belongs to another city',
      });
    }
  });

export const MAX_SEARCH_RADIUS_M = 50_000;
export const NearSchema = z.strictObject({
  lng: z.coerce.number().min(-180).max(180),
  lat: z.coerce.number().min(-90).max(90),
  radius_m: z.coerce.number().positive().max(MAX_SEARCH_RADIUS_M),
});

/** Public search: always limited to published businesses. */
export const BusinessQuerySchema = PaginationSchema.extend({
  city: SlugSchema.optional(),
  district: SlugSchema.optional(),
  category: SlugSchema.optional(),
  near: NearSchema.optional(),
}).superRefine((query, ctx) => {
  if (query.district && !query.city) {
    ctx.addIssue({ code: 'custom', path: ['district'], message: 'District requires a city' });
  }
});
export type BusinessQuery = z.infer<typeof BusinessQuerySchema>;
