import { type BusinessSort, SearchTextSchema, SlugSchema } from '@salonhub/shared';
import type { useTranslations } from 'next-intl';
import type { getPathname } from '@/i18n/navigation';

export type Href = Parameters<typeof getPathname>[0]['href'];

/** The part of a search that is in the path. */
export interface SearchPlace {
  /** Slugs. */
  city?: string;
  category?: string;
}

/** The part in the parameters. Only values that differ from the default are present. */
export interface SearchFilters {
  q?: string;
  /** Slug, only with a city. */
  district?: string;
  sort?: Exclude<BusinessSort, 'popular'>;
  /** From 2. */
  page?: number;
}

export type Search = SearchPlace & SearchFilters;

/** Address of a list. The only place that builds it. */
export function searchHref({ city, category, q, district, sort, page }: Search): Href {
  const entries = {
    q: q?.trim(),
    district: city && district,
    sort,
    page: page && page > 1 ? String(page) : undefined,
  };
  const query = Object.fromEntries(
    Object.entries(entries).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
  const parameters = Object.keys(query).length ? { query } : {};
  if (city && category) {
    return { pathname: '/[city]/salons/[category]', params: { city, category }, ...parameters };
  }
  if (city) return { pathname: '/[city]/salons', params: { city }, ...parameters };
  if (category) return { pathname: '/salons/[category]', params: { category }, ...parameters };
  return { pathname: '/salons', ...parameters };
}

/** Reads the parameters of an address. What is not valid counts as not given. */
export function parseSearch(params: URLSearchParams, { city }: SearchPlace): SearchFilters {
  const q = SearchTextSchema.safeParse(params.get('q'));
  const district = SlugSchema.safeParse(params.get('district'));
  const page = /^\d{1,6}$/.test(params.get('page') ?? '') ? Number(params.get('page')) : 1;
  return {
    ...(q.success && { q: q.data }),
    ...(city && district.success && { district: district.data }),
    ...(params.get('sort') === 'new' && { sort: 'new' as const }),
    ...(page > 1 && { page }),
  };
}

/** Heading of a list; the names are already in the language of the page. */
export function resultsTitle(
  t: ReturnType<typeof useTranslations<'salons'>>,
  { city, category }: { city?: string; category?: string },
) {
  if (city && category) return t('heading.category_city', { city, category });
  if (city) return t('heading.city', { city });
  if (category) return t('heading.category', { category });
  return t('heading.all');
}
