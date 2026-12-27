import type {
  BusinessCard,
  CatalogTree,
  CityWithDistricts,
  Paginated,
  PublicBusinessDetails,
  PublicCity,
  PublicImage,
  PublicProcedure,
  PublicReview,
} from '@salonhub/shared';

/** Data of the public pages. */
export const uuid = (number: number) =>
  `3f2b8c1e-5d47-4a9b-8c6d-${String(number).padStart(12, '0')}`;

export const kyiv: PublicCity = {
  slug: 'kyiv',
  name: { en: 'Kyiv', ua: 'Київ' },
  region: null,
};
export const lviv: PublicCity = {
  slug: 'lviv',
  name: { en: 'Lviv', ua: 'Львів' },
  region: { en: 'Lviv region', ua: 'Львівська область' },
};

export const kyivWithDistricts: CityWithDistricts = {
  ...kyiv,
  id: uuid(1),
  is_active: true,
  katottg_code: null,
  center: null,
  population: null,
  districts: [
    {
      id: uuid(2),
      city_id: uuid(1),
      slug: 'pecherskyi',
      name: { en: 'Pecherskyi', ua: 'Печерський' },
    },
  ],
};

export const categories: CatalogTree = [
  { id: uuid(10), slug: 'nails', name: 'Nails', groups: [] },
  { id: uuid(11), slug: 'massage', name: 'Massage', groups: [] },
];

export const card = (number: number, changes: Partial<BusinessCard> = {}): BusinessCard => ({
  id: uuid(100 + number),
  slug: `salon-${number}`,
  name: `Salon ${number}`,
  type: 'SALON',
  currency: 'UAH',
  rating_avg: 0,
  reviews_count: 0,
  category: { slug: 'nails', name: { en: 'Nails', ua: 'Нігті' } },
  address: `Main ${number}`,
  city: kyiv,
  image: null,
  procedures: [],
  ...changes,
});

export const cards = (count: number, from = 1) =>
  Array.from({ length: count }, (_, index) => card(from + index));

export const pageOf = (
  items: BusinessCard[],
  total = items.length,
  page = 1,
): Paginated<BusinessCard> => ({ items, total, page, page_size: 24 });

export const image = (number: number, kind: PublicImage['kind'] = 'GALLERY'): PublicImage => ({
  id: uuid(200 + number),
  kind,
  storage_key: `${number}.webp`,
  variants: [],
});

const node = (number: number, en: string, ua: string) => ({ id: uuid(number), name: { en, ua } });
export const nailsNode = node(300, 'Nails', 'Нігті');
export const hairNode = node(301, 'Hair', 'Волосся');
export const manicureGroup = node(310, 'Manicure', 'Манікюр');
export const cutGroup = node(311, 'Haircuts', 'Стрижки');

export const service = (
  number: number,
  changes: Partial<PublicProcedure> = {},
): PublicProcedure => ({
  id: uuid(400 + number),
  name: `Service ${number}`,
  duration_min: 60,
  price: 80000,
  price_type: 'FIXED',
  category: nailsNode,
  group: manicureGroup,
  images: [],
  is_bookable: true,
  ...changes,
});
export const services = (count: number) =>
  Array.from({ length: count }, (_, index) => service(index + 1));

export const review = (number: number, changes: Partial<PublicReview> = {}): PublicReview => ({
  id: uuid(500 + number),
  rating: 5,
  text: `Review ${number}`,
  reply_text: null,
  replied_at: null,
  created_at: '2026-05-04T07:00:00.000Z',
  author: { first_name: 'Iryna', last_name: 'Melnyk' },
  employee: { first_name: 'Olha', last_name: 'Bondar' },
  procedure: { name: 'Manicure' },
  ...changes,
});
export const reviewPage = (from: number, count: number, total: number, page = 1) => ({
  items: Array.from({ length: count }, (_, index) => review(from + index)),
  total,
  page,
  page_size: 10,
});

/** Only what every published business has. */
export const minimalBusiness: PublicBusinessDetails = {
  id: uuid(600),
  slug: 'anna',
  name: 'Nails by Anna',
  type: 'SALON',
  description: null,
  currency: 'UAH',
  timezone: 'Europe/Kyiv',
  phones: [],
  social_links: {},
  rating_avg: 0,
  reviews_count: 0,
  category: { slug: 'nails', name: { en: 'Nails', ua: 'Нігті' } },
  location: {
    address: 'Main 1',
    geo: { lng: 30.5, lat: 50.45 },
    directions_note: null,
    city: kyiv,
    district: null,
  },
  working_hours: [{ weekday: 1, opens_at: '09:00', closes_at: '19:00', is_closed: false }],
  images: [],
  procedures: [service(1)],
  employees: [],
};
