export const queryKeys = {
  health: ['health'] as const,
  me: ['users', 'me'] as const,
  myBusinesses: ['businesses', 'mine'] as const,
  business: (id: string) => ['businesses', id] as const,
  cities: (search: string) => ['cities', 'search', search] as const,
  city: (id: string) => ['cities', id] as const,
  addresses: (city_id: string, search: string) => ['cities', city_id, 'addresses', search] as const,
  catalog: (locale: string) => ['catalog', locale] as const,
};
