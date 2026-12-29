'use client';

import {
  BUSINESS_SORTS,
  type BusinessCard,
  type CityWithDistricts,
  localizeName,
  type Paginated,
} from '@salonhub/shared';
import { Notice, Pagination, Select } from '@salonhub/shared/components';
import { useBusinessSearchQuery } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { AddBusinessLink } from '@/components/AddBusinessLink';
import { BusinessCards } from '@/components/BusinessCards';
import type { CategoryLink } from '@/components/CategoriesProvider';
import { CategoryNav } from '@/components/CategoryNav';
import { LoadFailed } from '@/components/LoadFailed';
import { SearchForm } from '@/components/SearchForm';
import { Link, useRouter } from '@/i18n/navigation';
import {
  parseSearch,
  resultsTitle,
  type Search,
  type SearchFilters,
  searchHref,
} from '@/lib/search';

export interface SearchResultsProps {
  city: CityWithDistricts | null;
  category: CategoryLink | null;
  categories: CategoryLink[];
  /** The first page of the list without filters, loaded by the server. */
  list: Paginated<BusinessCard>;
  /** Title of the page, shown below the search. */
  heading?: ReactNode;
}

/**
 * The search and its results. The page is static, so its HTML has the list without filters; the
 * parameters of the address are applied in the browser.
 */
export function SearchResults(props: SearchResultsProps) {
  return (
    <Suspense fallback={<Results {...props} filters={{}} />}>
      <FilteredResults {...props} />
    </Suspense>
  );
}

function FilteredResults(props: SearchResultsProps) {
  const filters = parseSearch(useSearchParams(), { city: props.city?.slug });
  return <Results {...props} filters={filters} />;
}

function Results({
  city,
  category,
  categories,
  list: unfiltered,
  heading,
  filters,
}: SearchResultsProps & { filters: SearchFilters }) {
  const t = useTranslations('salons');
  const isFiltered = Object.keys(filters).length > 0;
  const search: Search = { city: city?.slug, category: category?.slug, ...filters };
  const filtered = useBusinessSearchQuery(
    { ...search, page_size: unfiltered.page_size },
    isFiltered,
  );
  const list = isFiltered ? filtered.data : unfiltered;

  return (
    <div className="flex flex-col gap-6">
      <SearchForm key={JSON.stringify(search)} search={search} city={city} />
      <CategoryNav categories={categories} search={search} withAll />
      {heading}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {list?.items.length ? (
          <p role="status" className="m-0 text-sm text-text-secondary">
            {t('found', { count: list.total })}
          </p>
        ) : (
          <span />
        )}
        <Filters search={search} city={city} />
      </div>
      {list ? (
        <List list={list} search={search} city={city} category={category} />
      ) : filtered.isError ? (
        <LoadFailed onRetry={() => void filtered.refetch()} />
      ) : (
        <p role="status" className="m-0 text-text-secondary">
          {t('loading')}
        </p>
      )}
    </div>
  );
}

function Filters({ search, city }: { search: Search; city: CityWithDistricts | null }) {
  const t = useTranslations('salons');
  const locale = useLocale();
  const router = useRouter();
  const change = (filters: SearchFilters) =>
    router.push(searchHref({ ...search, page: undefined, ...filters }), { scroll: false });

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
      {city?.districts.length ? (
        <Select
          className="sm:w-60"
          aria-label={t('district')}
          options={[
            { value: '', label: t('all_districts') },
            ...city.districts.map(({ slug, name }) => ({
              value: slug,
              label: localizeName(name, locale),
            })),
          ]}
          value={search.district ?? ''}
          onChange={(district) => change({ district: district || undefined })}
        />
      ) : null}
      <Select
        className="sm:w-60"
        aria-label={t('sort')}
        options={BUSINESS_SORTS.map((sort) => ({ value: sort, label: t(`sort_by.${sort}`) }))}
        value={search.sort ?? 'popular'}
        onChange={(sort) => change({ sort: sort === 'new' ? sort : undefined })}
      />
    </div>
  );
}

interface ListProps {
  list: Paginated<BusinessCard>;
  search: Search;
  city: CityWithDistricts | null;
  category: CategoryLink | null;
}

function List({ list, search, city, category }: ListProps) {
  const t = useTranslations('salons');
  if (!list.total) return <NothingFound search={search} city={city} category={category} />;
  if (!list.items.length) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Notice>{t('after_last')}</Notice>
        <Link href={searchHref({ ...search, page: undefined })}>{t('first_page')}</Link>
      </div>
    );
  }
  return (
    <>
      <BusinessCards businesses={list.items} as="h2" />
      <Pagination
        page={list.page}
        total_pages={Math.ceil(list.total / list.page_size)}
        hrefOf={(page) => searchHref({ ...search, page })}
        linkComponent={Link}
        label={t('pages')}
        previousLabel={t('previous')}
        nextLabel={t('next')}
        pageLabel={(page) => t('page', { page })}
      />
    </>
  );
}

/** Offers to remove the narrowest restriction: the text, then the district, category and city. */
function NothingFound({ search, city, category }: Omit<ListProps, 'list'>) {
  const t = useTranslations('salons');
  const tSite = useTranslations('site');
  const locale = useLocale();
  const { q, district } = search;
  if (!q && !district && !category && !city) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Notice>{t('nothing_yet')}</Notice>
        <AddBusinessLink>{tSite('add_business')}</AddBusinessLink>
      </div>
    );
  }
  const names = {
    city: city ? localizeName(city.name, locale) : undefined,
    category: category?.name,
  };
  const wider: Search = { ...search, page: undefined };
  if (q) wider.q = undefined;
  else if (district) wider.district = undefined;
  else if (category) wider.category = names.category = undefined;
  else wider.city = names.city = undefined;
  return (
    <div className="flex flex-col items-start gap-4">
      <Notice>{t('nothing_found')}</Notice>
      <Link href={searchHref(wider)}>
        {!q && district ? t('whole_city') : t('show_all', { title: resultsTitle(t, names) })}
      </Link>
    </div>
  );
}
