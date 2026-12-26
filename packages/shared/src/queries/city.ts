import { useQuery } from '@tanstack/react-query';
import {
  type AddressSuggestion,
  type City,
  type CityWithDistricts,
  MIN_ADDRESS_SEARCH,
} from '../schemas/location';
import { useApi } from './api-provider';
import { queryKeys } from './keys';

/** Cities by the beginning of a word of the name; the largest ones for an empty text. */
export function useCitiesQuery(search: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.cities(search),
    queryFn: () => api.get<City[]>('/cities', { params: { search } }),
  });
}

/** One city with its districts; nothing is loaded until a city is chosen. */
export function useCityQuery(id: string | null) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.city(id ?? ''),
    queryFn: () => api.get<CityWithDistricts>(`/cities/${id}`),
    enabled: Boolean(id),
  });
}

/** Addresses of a city. Suggestions only help, so a failure is final and quick. */
export function useAddressesQuery(city_id: string | null, search: string) {
  const api = useApi();
  const text = search.trim();
  return useQuery({
    queryKey: queryKeys.addresses(city_id ?? '', text),
    queryFn: () =>
      api.get<AddressSuggestion[]>(`/cities/${city_id}/addresses`, { params: { search: text } }),
    enabled: Boolean(city_id) && text.length >= MIN_ADDRESS_SEARCH,
    retry: false,
  });
}
