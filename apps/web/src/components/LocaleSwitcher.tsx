'use client';

import { routing } from '@salonhub/internationalization';
import { useLocale, useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import { useRedirectQuery } from '@/components/AfterSignIn';
import { Link, usePathname } from '@/i18n/navigation';

export function LocaleSwitcher() {
  return (
    // The query is unknown while a static page is built: its HTML gets the links without it.
    <Suspense fallback={<LocaleLinks />}>
      <LocaleLinksWithRedirect />
    </Suspense>
  );
}

/** Keeps the page to return to when the language is changed on a sign-in page. */
function LocaleLinksWithRedirect() {
  return <LocaleLinks query={useRedirectQuery()} />;
}

function LocaleLinks({ query }: { query?: { redirect: string } }) {
  const t = useTranslations('language');
  const current = useLocale();
  const pathname = usePathname();
  const params = useParams();

  return (
    <nav aria-label={t('label')} className="flex gap-3 text-sm">
      {routing.locales.map((locale) => (
        <Link
          key={locale}
          // @ts-expect-error -- pathname and params always match for the current route
          href={{ pathname, params, query }}
          locale={locale}
          aria-current={locale === current ? 'true' : undefined}
          className={locale === current ? 'font-semibold text-text-primary' : undefined}
        >
          {t(locale)}
        </Link>
      ))}
    </nav>
  );
}
