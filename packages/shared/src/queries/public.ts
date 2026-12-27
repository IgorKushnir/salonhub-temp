import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import type { ApiClient } from '../api';
import type { BookingOptions } from '../schemas/booking';
import type { BusinessCard, PublicBusinessDetails } from '../schemas/business-details';
import type { CatalogTree } from '../schemas/catalog';
import type {
  BusinessQueryInput,
  City,
  CityWithCount,
  CityWithDistricts,
} from '../schemas/location';
import type { PublicReview } from '../schemas/review';
import type { Paginated } from '../types';
import { queryKeys } from './keys';
import { PAGES } from './pages';

/** The end of a session does not remove this data: it is the same for everybody. */
const meta = { is_public: true };

/**
 * What anybody may see. Definitions without hooks, because server components load most of it; the
 * hooks for the browser are in `marketplace.ts`.
 */
export const publicQueries = {
  businesses: (api: ApiClient, query: BusinessQueryInput) =>
    queryOptions({
      queryKey: queryKeys.publicBusinesses(query),
      queryFn: () => api.get<Paginated<BusinessCard>>('/businesses', { params: query }),
      meta,
    }),
  /** Also answers to an earlier address of the business; `slug` is always the current one. */
  business: (api: ApiClient, slug: string) =>
    queryOptions({
      queryKey: queryKeys.publicBusiness(slug),
      queryFn: () =>
        api.get<PublicBusinessDetails>(`/businesses/by-slug/${encodeURIComponent(slug)}`),
      meta,
    }),
  /** What can be chosen for a visit. "Not found" when the procedure cannot be booked online. */
  booking: (api: ApiClient, slug: string, procedure_id: string) =>
    queryOptions({
      queryKey: queryKeys.bookingOptions(slug, procedure_id),
      queryFn: () =>
        api.get<BookingOptions>(
          `/businesses/by-slug/${encodeURIComponent(slug)}/procedures/${procedure_id}/booking`,
        ),
      meta,
    }),
  reviews: (api: ApiClient, slug: string) =>
    infiniteQueryOptions({
      queryKey: queryKeys.publicReviews(slug),
      queryFn: ({ pageParam: page }) =>
        api.get<Paginated<PublicReview>>(
          `/businesses/by-slug/${encodeURIComponent(slug)}/reviews`,
          { params: { page, page_size: REVIEWS_PAGE_SIZE } },
        ),
      ...PAGES,
      meta,
    }),
  /** Active categories with their groups, named in the given language. */
  catalog: (api: ApiClient, locale: string) =>
    queryOptions({
      queryKey: queryKeys.catalog(locale),
      queryFn: () => api.get<CatalogTree>('/catalog', { params: { locale } }),
      meta,
    }),
  city: (api: ApiClient, slug: string) =>
    queryOptions({
      queryKey: queryKeys.publicCity(slug),
      queryFn: () => api.get<CityWithDistricts>(`/cities/by-slug/${encodeURIComponent(slug)}`),
      meta,
    }),
  /** Every city with published businesses, those with the most first. */
  cities: (api: ApiClient) =>
    queryOptions({
      queryKey: queryKeys.publicCities,
      queryFn: () => api.get<CityWithCount[]>('/cities/with-businesses'),
      meta,
    }),
  /** Up to 20 cities with published businesses whose name matches the text. */
  citySearch: (api: ApiClient, search: string) =>
    queryOptions({
      queryKey: queryKeys.publicCitySearch(search),
      queryFn: () => api.get<City[]>('/cities', { params: { search, with_businesses: true } }),
      meta,
    }),
  /** Slugs of the categories that have published businesses in a city. */
  cityCategories: (api: ApiClient, city: string) =>
    queryOptions({
      queryKey: queryKeys.cityCategories(city),
      queryFn: () => api.get<string[]>('/catalog/with-businesses', { params: { city } }),
      meta,
    }),
};

export const REVIEWS_PAGE_SIZE = 10;
