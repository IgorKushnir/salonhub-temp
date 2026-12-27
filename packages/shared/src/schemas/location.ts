import { z } from 'zod';
import {
  GeoPointSchema,
  LocalizedNameSchema,
  MAX_INT,
  PaginationSchema,
  SlugSchema,
  textSchema,
  UuidSchema,
} from './common';

const city = { slug: SlugSchema, name: LocalizedNameSchema, is_active: z.boolean() };
/** From the state register and GeoNames; empty for a city that an admin added by hand. */
const cityDetails = {
  /** Code of the KATOTTG register: the stable key for updates of the list. */
  katottg_code: z
    .string()
    .regex(/^UA\d{17}$/)
    .nullable(),
  /** Tells places with one name apart, for example `Kyiv region`. */
  region: LocalizedNameSchema.nullable(),
  center: GeoPointSchema.nullable(),
  population: z.int().min(0).max(MAX_INT).nullable(),
};

export const CitySchema = z.object({ id: UuidSchema, ...city, ...cityDetails });
export type City = z.infer<typeof CitySchema>;
export const CreateCitySchema = z.strictObject({
  ...city,
  is_active: city.is_active.default(true),
  katottg_code: cityDetails.katottg_code.default(null),
  region: cityDetails.region.default(null),
  center: cityDetails.center.default(null),
  population: cityDetails.population.default(null),
});
export type CreateCityInput = z.input<typeof CreateCitySchema>;
export const UpdateCitySchema = z.strictObject({ ...city, ...cityDetails }).partial();
export type UpdateCityInput = z.input<typeof UpdateCitySchema>;

const district = { slug: SlugSchema, name: LocalizedNameSchema };

export const DistrictSchema = z.object({ id: UuidSchema, city_id: UuidSchema, ...district });
export type District = z.infer<typeof DistrictSchema>;
export const CreateDistrictSchema = z.strictObject({ city_id: UuidSchema, ...district });
export type CreateDistrictInput = z.input<typeof CreateDistrictSchema>;
export const UpdateDistrictSchema = z.strictObject(district).partial();
export type UpdateDistrictInput = z.input<typeof UpdateDistrictSchema>;

/** Cities by the beginning of any word of the name; the largest ones without a text. */
export const CityQuerySchema = z.strictObject({
  search: z.string().trim().max(120).default(''),
  /** Only cities with at least one published business. Text, because it is part of the address. */
  with_businesses: z.stringbool({ truthy: ['true'], falsy: ['false'] }).default(false),
});
export type CityQuery = z.infer<typeof CityQuerySchema>;

export const CityWithDistrictsSchema = CitySchema.extend({ districts: z.array(DistrictSchema) });
export type CityWithDistricts = z.infer<typeof CityWithDistrictsSchema>;

/** A city as part of a public address or card. */
export const PublicCitySchema = CitySchema.pick({ slug: true, name: true, region: true });
export type PublicCity = z.infer<typeof PublicCitySchema>;
export const CityWithCountSchema = PublicCitySchema.extend({ businesses_count: z.int().min(1) });
export type CityWithCount = z.infer<typeof CityWithCountSchema>;

export const MIN_ADDRESS_SEARCH = 3;
/** The beginning of a street, with or without a house number. */
export const AddressQuerySchema = z.strictObject({
  search: z.string().trim().min(MIN_ADDRESS_SEARCH).max(200),
});
export type AddressQuery = z.infer<typeof AddressQuerySchema>;

export const AddressSuggestionSchema = z.object({
  /** Street and house number in Ukrainian, without the city. */
  address: textSchema(300),
  geo: GeoPointSchema,
  /** A house; false for a street only. */
  is_exact: z.boolean(),
});
export type AddressSuggestion = z.infer<typeof AddressSuggestionSchema>;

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

/** Creates or replaces the whole location; optional values that are not sent are cleared. */
export const SetLocationSchema = z.strictObject({
  ...location,
  place_id: PlaceIdSchema.nullable().default(null),
  district_id: UuidSchema.nullable().default(null),
  directions_note: DirectionsNoteSchema.nullable().default(null),
});
export type SetLocationInput = z.input<typeof SetLocationSchema>;

/** The location page: nothing is chosen at first, and an empty note means that there is none. */
export const LocationFormSchema = z.strictObject({
  city_id: location.city_id,
  district_id: UuidSchema.nullable(),
  address: location.address,
  geo: GeoPointSchema.nullable().transform((geo, ctx) => {
    if (geo) return geo;
    ctx.addIssue({ code: 'custom', message: 'The point is not placed' });
    return z.NEVER;
  }),
  directions_note: z
    .string()
    .trim()
    .max(500)
    .transform((note) => note || null),
});
export type LocationFormInput = z.input<typeof LocationFormSchema>;
export type LocationFormOutput = z.output<typeof LocationFormSchema>;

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

export const BUSINESS_SORTS = ['popular', 'new'] as const;
export type BusinessSort = (typeof BUSINESS_SORTS)[number];
/** What people type to find a business. */
export const SearchTextSchema = z.string().trim().min(2).max(100);

/** The search of the public pages. An empty text or no city means any. */
export const SearchFormSchema = z.strictObject({
  q: z
    .string()
    .trim()
    .refine((q) => !q || SearchTextSchema.safeParse(q).success),
  city: SlugSchema.nullable(),
});
export type SearchFormInput = z.infer<typeof SearchFormSchema>;

/** Public search: always limited to published businesses. With `near`, the distance decides. */
export const BusinessQuerySchema = PaginationSchema.extend({
  city: SlugSchema.optional(),
  district: SlugSchema.optional(),
  category: SlugSchema.optional(),
  near: NearSchema.optional(),
  q: SearchTextSchema.optional(),
  sort: z.enum(BUSINESS_SORTS).default('popular'),
}).superRefine((query, ctx) => {
  if (query.district && !query.city) {
    ctx.addIssue({ code: 'custom', path: ['district'], message: 'District requires a city' });
  }
});
export type BusinessQuery = z.infer<typeof BusinessQuerySchema>;
export type BusinessQueryInput = z.input<typeof BusinessQuerySchema>;
