export const queryKeys = {
  health: ['health'] as const,
  /** Every list of the visits of the signed-in user. */
  allMyVisits: ['me', 'visits'] as const,
  myVisits: (period: string) => ['me', 'visits', period] as const,
  /** Every list of reviews of a business that its staff see, and the number to answer. */
  businessReviews: (business_id: string) => ['businesses', business_id, 'reviews'] as const,
  businessReviewList: (business_id: string, unanswered: boolean) =>
    ['businesses', business_id, 'reviews', 'list', unanswered] as const,
  unansweredReviews: (business_id: string) =>
    ['businesses', business_id, 'reviews', 'unanswered'] as const,
  me: ['users', 'me'] as const,
  /** Private: the avatar of the signed-in user. */
  myImages: ['me', 'images'] as const,
  myBusinesses: ['businesses', 'mine'] as const,
  business: (id: string) => ['businesses', id] as const,
  /** Businesses of others where the user works. */
  workingBusinesses: ['businesses', 'working'] as const,
  /** Images of a business, or of one of its procedures or employees. */
  businessImages: (business_id: string, owner_type: string, owner_id: string) =>
    ['businesses', business_id, 'images', owner_type, owner_id] as const,
  discounts: (business_id: string) => ['businesses', business_id, 'discounts'] as const,
  reminderSettings: (business_id: string) =>
    ['businesses', business_id, 'reminder-settings'] as const,
  reminderChannels: (business_id: string) =>
    ['businesses', business_id, 'reminder-channels'] as const,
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
  /** Below `appointments`, so that every change of a visit also reaches the statistics. */
  statistics: (business_id: string, query: object) =>
    ['businesses', business_id, 'appointments', 'statistics', query] as const,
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
  /** Businesses that wait for approval. */
  adminBusinesses: ['admin', 'businesses', 'waiting'] as const,
  adminBusiness: (id: string) => ['admin', 'businesses', 'one', id] as const,
  adminSuggestions: ['admin', 'suggestions'] as const,
  admins: ['admin', 'admins'] as const,
  adminInvites: ['admin', 'invites'] as const,
  adminInvite: (token: string) => ['admin-invites', token] as const,
  /** Private: whether the signed-in user has saved a business. */
  favorite: (business_id: string) => ['favorites', business_id] as const,
  /** Private: the businesses the signed-in user has saved. Below `favorites`. */
  myFavorites: ['favorites', 'mine'] as const,
  /** Private: the reviews the signed-in user wrote. */
  myReviews: ['me', 'reviews'] as const,
  /** What anybody may see, loaded by the public pages. */
  publicBusinesses: (query: object) => ['public', 'businesses', query] as const,
  publicBusiness: (slug: string) => ['public', 'business', slug] as const,
  publicReviews: (slug: string) => ['public', 'business', slug, 'reviews'] as const,
  bookingOptions: (slug: string, procedure_id: string) =>
    ['public', 'business', slug, 'booking', procedure_id] as const,
  /** Free times of every employee and period. */
  freeTimes: (slug: string, procedure_id: string) =>
    ['public', 'business', slug, 'free-times', procedure_id] as const,
  freeTimesOf: (slug: string, procedure_id: string, query: object) =>
    ['public', 'business', slug, 'free-times', procedure_id, query] as const,
  /** Cities with published businesses. */
  publicCities: ['public', 'cities'] as const,
  publicCitySearch: (search: string) => ['public', 'cities', 'search', search] as const,
  publicCity: (slug: string) => ['public', 'cities', 'one', slug] as const,
  /** Categories with published businesses in a city. */
  cityCategories: (city: string) => ['public', 'cities', 'categories', city] as const,
  cities: (search: string) => ['cities', 'search', search] as const,
  city: (id: string) => ['cities', id] as const,
  addresses: (city_id: string, search: string) => ['cities', city_id, 'addresses', search] as const,
  /** The catalog in every language. */
  catalogs: ['catalog'] as const,
  catalog: (locale: string) => ['catalog', locale] as const,
};
