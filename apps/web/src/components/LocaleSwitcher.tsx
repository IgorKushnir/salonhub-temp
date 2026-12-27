'use client';

import { routing } from '@salonhub/internationalization';
import { useLocale, useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Link, usePathname } from '@/i18n/navigation';

export function LocaleSwitcher() {
  return (
    // The query is unknown while a static page is built: its HTML gets the links without it.
    <Suspense fallback={<LocaleLinks />}>
      <LocaleLinksWithQuery />
    </Suspense>
  );
}

/** Keeps the search and its filters, or the page to return to after sign-in. */
function LocaleLinksWithQuery() {
  return <LocaleLinks query={Object.fromEntries(useSearchParams())} />;
}

function LocaleLinks({ query }: { query?: Record<string, string> }) {
  const t = useTranslations('language');
  const current = useLocale();
  const pathname = usePathname();
  const params = useParams();

  return (
    <nav aria-label={t('label')} className="flex gap-1 rounded-lg border border-border p-1 text-sm">
      {routing.locales.map((locale) => (
        <Link
          key={locale}
          // @ts-expect-error -- pathname and params always match for the current route
          href={{ pathname, params, query }}
          locale={locale}
          aria-current={locale === current ? 'true' : undefined}
          className={`rounded-md px-2 py-1 text-text-primary ${
            locale === current ? 'bg-surface-muted font-semibold' : ''
          }`}
        >
          {t(locale)}
        </Link>
      ))}
    </nav>
  );
}
