export const queryKeys = {
  health: ['health'] as const,
  me: ['users', 'me'] as const,
  myBusinesses: ['businesses', 'mine'] as const,
  business: (id: string) => ['businesses', id] as const,
  /** Businesses of others where the user works. */
  workingBusinesses: ['businesses', 'working'] as const,
  procedures: (business_id: string) => ['businesses', business_id, 'procedures'] as const,
  procedure: (business_id: string, id: string) =>
    ['businesses', business_id, 'procedures', id] as const,
  employees: (business_id: string) => ['businesses', business_id, 'employees'] as const,
  employee: (business_id: string, id: string) =>
    ['businesses', business_id, 'employees', id] as const,
  catalogSuggestions: (business_id: string) =>
    ['businesses', business_id, 'catalog-suggestions'] as const,
  invite: (token: string) => ['invites', token] as const,
  cities: (search: string) => ['cities', 'search', search] as const,
  city: (id: string) => ['cities', id] as const,
  addresses: (city_id: string, search: string) => ['cities', city_id, 'addresses', search] as const,
  catalog: (locale: string) => ['catalog', locale] as const,
};
