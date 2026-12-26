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
  /** Every list of visits, and each opened one. */
  appointments: (business_id: string) => ['businesses', business_id, 'appointments'] as const,
  appointmentList: (business_id: string, filters: object) =>
    ['businesses', business_id, 'appointments', 'list', filters] as const,
  /** Below `appointments`, so that every change of a visit also reaches the calendar. */
  calendar: (business_id: string, query: object) =>
    ['businesses', business_id, 'appointments', 'calendar', query] as const,
  appointment: (business_id: string, id: string) =>
    ['businesses', business_id, 'appointments', 'one', id] as const,
  busyTimes: (business_id: string) => ['businesses', business_id, 'busy-times'] as const,
  busyTimesOf: (business_id: string, employee_id: string, date: string) =>
    ['businesses', business_id, 'busy-times', employee_id, date] as const,
  /** Every search for clients, and each opened one. */
  clients: (business_id: string) => ['businesses', business_id, 'clients'] as const,
  clientList: (business_id: string, search: string) =>
    ['businesses', business_id, 'clients', 'list', search] as const,
  client: (business_id: string, id: string) =>
    ['businesses', business_id, 'clients', 'one', id] as const,
  catalogSuggestions: (business_id: string) =>
    ['businesses', business_id, 'catalog-suggestions'] as const,
  invite: (token: string) => ['invites', token] as const,
  cities: (search: string) => ['cities', 'search', search] as const,
  city: (id: string) => ['cities', id] as const,
  addresses: (city_id: string, search: string) => ['cities', city_id, 'addresses', search] as const,
  catalog: (locale: string) => ['catalog', locale] as const,
};
