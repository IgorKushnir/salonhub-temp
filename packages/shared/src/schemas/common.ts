import { z } from 'zod';
import { defaultLocale, locales } from '../locales';

/** Largest value of a PostgreSQL `integer`. */
export const MAX_INT = 2_147_483_647;

export const UuidSchema = z.uuid();

/** A set of ids without repetitions. */
export const uniqueIdsSchema = z
  .array(UuidSchema)
  .max(1000)
  .superRefine((ids, ctx) => {
    const seen = new Set<string>();
    ids.forEach((id, index) => {
      const key = id.toLowerCase();
      if (seen.has(key)) ctx.addIssue({ code: 'custom', path: [index], message: 'Repeated id' });
      seen.add(key);
    });
  });

/** The `:id` part of an address. */
export const IdParamsSchema = z.strictObject({ id: UuidSchema });
/** Addresses below `/businesses/:business_id`. */
export const BusinessParamsSchema = z.strictObject({ business_id: UuidSchema });
export const BusinessItemParamsSchema = z.strictObject({ business_id: UuidSchema, id: UuidSchema });

/** E.164, for example `+380501234567`. */
export const PhoneSchema = z.string().regex(/^\+[1-9]\d{7,14}$/, 'Phone must be in E.164 format');

export const EmailSchema = z.email().max(254).toLowerCase();

/** Lowercase ASCII letters, digits and single hyphens. */
export const SlugSchema = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase letters, digits and hyphens');

/** The `:slug` part of a public address. */
export const SlugParamsSchema = z.strictObject({ slug: SlugSchema });

/** ISO 8601 instant in UTC, for example `2026-05-04T07:00:00.000Z`. */
export const DateTimeSchema = z.iso.datetime();

/** Calendar date `YYYY-MM-DD`, local to the business. */
export const DateSchema = z.iso.date();

/** Time of day `HH:mm`, local to the business. */
export const TimeSchema = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:mm');

/** ISO weekday: Monday is 1, Sunday is 7. */
export const WeekdaySchema = z.int().min(1).max(7);

export function isTimezone(value: string): boolean {
  if (!/^[A-Za-z]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const DEFAULT_TIMEZONE = 'Europe/Kyiv';
export const TimezoneSchema = z.string().refine(isTimezone, 'Unknown IANA timezone');

export const GeoPointSchema = z.object({
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
});
export type GeoPoint = z.infer<typeof GeoPointSchema>;

export const LocaleSchema = z.enum(locales);

/** A translated name: every supported locale is required. */
export const LocalizedNameSchema = z.record(LocaleSchema, z.string().trim().min(1).max(120));
export type LocalizedName = z.infer<typeof LocalizedNameSchema>;

/** Name in the requested locale, falling back to the default one. */
export function localizeName(name: Partial<Record<string, string>>, locale: string): string {
  return name[locale] ?? name[defaultLocale] ?? '';
}

/** Integer amount in minor units (kopiykas for UAH). */
export const MoneySchema = z.int().min(0).max(MAX_INT);

/** To support another currency, add its ISO 4217 code here (and to the database `CHECK`s). */
export const SUPPORTED_CURRENCIES = ['UAH'] as const;
export const DEFAULT_CURRENCY = 'UAH' as const;
export const CurrencySchema = z.enum(SUPPORTED_CURRENCIES);
export type Currency = z.infer<typeof CurrencySchema>;

/** `50000`, `UAH` → `500.00 UAH`. */
export function formatMoney(amount: number, currency: Currency): string {
  return `${(amount / 100).toFixed(2)} ${currency}`;
}

export const MAX_PAGE_SIZE = 50;
/** Query strings carry text, so numbers are coerced. */
export const PaginationSchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});

/** Optional free text: trimmed, and never an empty string. */
export const textSchema = (max: number) => z.string().trim().min(1).max(max);

/** For a field of a form that may stay empty: `null` then. */
export const emptyAsNull = <T extends z.ZodType<string, string>>(schema: T) =>
  z.union([
    z
      .string()
      .trim()
      .length(0)
      .transform(() => null),
    schema,
  ]);
