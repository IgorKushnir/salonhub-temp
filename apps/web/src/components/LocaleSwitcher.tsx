'use client';

import { routing } from '@salonhub/internationalization';
import { DropdownMenu, type DropdownMenuLinkProps } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import { type ComponentProps, Suspense } from 'react';
import { Link, usePathname } from '@/i18n/navigation';

type Locale = (typeof routing.locales)[number];

/** The language choice of a wide screen. */
export function LocaleSwitcher() {
  const t = useTranslations('language');
  const current = useLocale() as Locale;
  return (
    <DropdownMenu
      align="start"
      trigger={t(`${current}_short`)}
      triggerLabel={`${t('label')}: ${t(current)}`}
      linkComponent={LocaleLink}
      items={routing.locales.map((locale) => ({
        key: locale,
        label: t(locale),
        href: locale,
        active: locale === current,
      }))}
    />
  );
}

/** A link to the current page in another language. Its `href` is the locale. */
export function LocaleLink(props: LocaleLinkProps) {
  return (
    // The query is unknown while a static page is built: its HTML gets the link without it.
    <Suspense fallback={<PageLink {...props} />}>
      <PageLinkWithQuery {...props} />
    </Suspense>
  );
}

type LocaleLinkProps = Omit<DropdownMenuLinkProps, 'href'> & { href: string };

/** Keeps the search and its filters, or the page to return to after sign-in. */
function PageLinkWithQuery(props: LocaleLinkProps) {
  return <PageLink {...props} query={Object.fromEntries(useSearchParams())} />;
}

function PageLink({ href, query, ...props }: LocaleLinkProps & { query?: Record<string, string> }) {
  const pathname = usePathname();
  const params = useParams();
  return (
    <Link
      {...props}
      // Pathname and params always match for the current route.
      href={{ pathname, params, query } as ComponentProps<typeof Link>['href']}
      locale={href as Locale}
    />
  );
}
