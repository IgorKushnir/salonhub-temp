/** Single source of the supported locales. Re-exported by `@salonhub/internationalization`. */
export const locales = ['en', 'ua'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}
