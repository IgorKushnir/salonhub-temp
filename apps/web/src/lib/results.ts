import { SlugSchema } from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { publicQueries } from '@salonhub/shared/queries/public';
import { notFound } from 'next/navigation';
import type { SearchPlace } from './search';
import { load, serverApi } from './server-api';

export const RESULTS_PAGE_SIZE = 24;

const isSlug = (value: string | undefined) =>
  value === undefined || SlugSchema.safeParse(value).success;

async function loadCity(slug: string) {
  try {
    return await load(publicQueries.city(serverApi, slug));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

/**
 * Everything of a results page that does not depend on its parameters. A page of a city exists only
 * with businesses. Any failure of the API is thrown, so that it never looks like an empty list.
 */
export async function loadResults(locale: string, place: SearchPlace) {
  const { city: city_slug, category: category_slug } = place;
  if (!isSlug(city_slug) || !isSlug(category_slug)) notFound();
  const [all, city, slugs, list] = await Promise.all([
    load(publicQueries.catalog(serverApi, locale)),
    city_slug ? loadCity(city_slug) : null,
    city_slug ? load(publicQueries.cityCategories(serverApi, city_slug)) : null,
    load(publicQueries.businesses(serverApi, { ...place, page_size: RESULTS_PAGE_SIZE })),
  ]);
  const category = all.find(({ slug }) => slug === category_slug) ?? null;
  if (category_slug && !category) notFound();
  if (city && !list.total) notFound();
  return {
    city,
    category,
    /** On a page of a city only those that have businesses there. */
    categories: slugs ? all.filter(({ slug }) => slugs.includes(slug)) : all,
    list,
  };
}

export type Results = Awaited<ReturnType<typeof loadResults>>;
