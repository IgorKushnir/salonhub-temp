import { routing } from '@salonhub/internationalization';
import { localizeName } from '@salonhub/shared';
import { LinkGrid, Typography } from '@salonhub/shared/components';
import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ResultsBreadcrumbs } from '@/components/ResultsBreadcrumbs';
import { SearchResults } from '@/components/SearchResults';
import { Link } from '@/i18n/navigation';
import { loadResults } from '@/lib/results';
import { resultsTitle, searchHref } from '@/lib/search';
import { localizedAlternates } from '@/lib/seo';

/** Of any of the four results pages. */
export interface ResultsParams {
  locale: string;
  city?: string;
  category?: string;
}

async function loadPage({ locale, city, category }: ResultsParams) {
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const [t, results] = await Promise.all([
    getTranslations({ locale, namespace: 'salons' }),
    loadResults(locale, { city, category }),
  ]);
  const title = resultsTitle(t, {
    city: results.city ? localizeName(results.city.name, locale) : undefined,
    category: results.category?.name,
  });
  return { locale, t, title, results };
}

export async function resultsMetadata(params: Promise<ResultsParams>): Promise<Metadata> {
  const place = await params;
  const { locale, t, title, results } = await loadPage(place);
  return {
    title: `${title} | SalonHub`,
    description: t('description', { title }),
    // Without parameters: the HTML is the same for all of them.
    alternates: localizedAlternates(
      locale,
      searchHref({ city: place.city, category: place.category }),
    ),
    ...(results.list.total ? {} : { robots: { index: false } }),
  };
}

/**
 * Businesses of a city, of a category, of both or of all. The page is static, so it must not read
 * parameters of the address, cookies or headers.
 */
export async function ResultsPage({ params }: { params: Promise<ResultsParams> }) {
  const { locale, t, title, results } = await loadPage(await params);
  const { city, category, categories } = results;
  const region = city?.region;
  const others = city ? categories.filter(({ slug }) => slug !== category?.slug) : [];
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6">
      <ResultsBreadcrumbs title={title} city={city?.slug} category={category} />
      <SearchResults
        {...results}
        heading={
          <div className="flex flex-col gap-1">
            <Typography variant="title-xl">{title}</Typography>
            {/* Several places can have one name. */}
            {region ? (
              <Typography color="secondary">{localizeName(region, locale)}</Typography>
            ) : null}
          </div>
        }
      />
      {city && others.length ? (
        <section aria-labelledby="other-categories" className="mt-6 flex flex-col gap-4">
          <Typography variant="title-l" id="other-categories">
            {t('other_categories')}
          </Typography>
          <LinkGrid
            linkComponent={Link}
            links={others.map(({ slug, name }) => ({
              key: slug,
              label: resultsTitle(t, { city: localizeName(city.name, locale), category: name }),
              href: searchHref({ city: city.slug, category: slug }),
            }))}
          />
        </section>
      ) : null}
    </main>
  );
}
