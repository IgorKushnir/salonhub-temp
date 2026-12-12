import { htmlLang, routing, type Locale } from '@salonhub/internationalization';
import type { Metadata } from 'next';
import { getPathname } from '@/i18n/navigation';

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

type Href = Parameters<typeof getPathname>[0]['href'];

/** Canonical + hreflang alternates for a route, using each locale's localized URL. */
export function localizedAlternates(locale: Locale, href: Href): Metadata['alternates'] {
  const url = (l: Locale) => `${siteUrl}${getPathname({ locale: l, href })}`;
  return {
    canonical: url(locale),
    languages: {
      ...Object.fromEntries(routing.locales.map((l) => [htmlLang[l], url(l)])),
      'x-default': url(routing.defaultLocale),
    },
  };
}
