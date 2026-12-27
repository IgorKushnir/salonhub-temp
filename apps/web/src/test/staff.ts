import type {
  CatalogSuggestion,
  CatalogTree,
  StaffEmployee,
  StaffProcedure,
} from '@salonhub/shared';
import { answers, business, category_id } from './business';
import { user } from './render';

const id = (n: number) => `1a2b3c4d-5e6f-4a7b-8c9d-${String(n).padStart(12, '0')}`;
export const hair_id = '6b2d4f68-0e1c-4d3f-9a52-7c8b9d0e1f2a';
export const groups = { manicure: id(1), nails_other: id(2), haircuts: id(3) };

export const tree: CatalogTree = [
  {
    id: category_id,
    slug: 'nails',
    name: 'Nail services',
    groups: [
      { id: groups.manicure, slug: 'manicure', name: 'Manicure' },
      { id: groups.nails_other, slug: 'other', name: 'Other' },
    ],
  },
  {
    id: hair_id,
    slug: 'hair',
    name: 'Hair',
    groups: [{ id: groups.haircuts, slug: 'haircuts', name: 'Haircuts' }],
  },
];

export const french: StaffProcedure = {
  id: id(11),
  business_id: business.id,
  name: 'Французький манікюр',
  group_id: groups.manicure,
  duration_min: 60,
  buffer_after_min: 0,
  price_type: 'FROM',
  price: 100000,
  online_booking: true,
  status: 'ACTIVE',
  category: { id: category_id, name: { en: 'Nail services', ua: 'Нігті' } },
  group: { id: groups.manicure, name: { en: 'Manicure', ua: 'Манікюр' } },
  employee_ids: [],
  suggestion: null,
};
export const haircut: StaffProcedure = {
  ...french,
  id: id(12),
  name: 'Haircut',
  group_id: groups.haircuts,
  duration_min: 95,
  price_type: 'FREE',
  price: null,
  status: 'INACTIVE',
  category: { id: hair_id, name: { en: 'Hair', ua: 'Волосся' } },
  group: { id: groups.haircuts, name: { en: 'Haircuts', ua: 'Стрижки' } },
};

/** Suggestions that wait: a group for nails, and a category closest to hair. */
export const laser: CatalogSuggestion = {
  id: id(31),
  kind: 'GROUP',
  category: french.category,
  nearest_category: null,
  name: 'Японський манікюр',
  comment: null,
  status: 'PENDING',
  reason: null,
  result: null,
  created_at: '2026-01-01T00:00:00.000Z',
};
export const tattoo: CatalogSuggestion = {
  ...laser,
  id: id(32),
  kind: 'CATEGORY',
  category: null,
  nearest_category: haircut.category,
  name: 'Tattoo',
};
/** A procedure in "Other" that is linked to the suggestion of a group. */
export const linked = (
  status: 'PENDING' | 'REJECTED' = 'PENDING',
  reason: string | null = null,
): StaffProcedure => ({
  ...french,
  group_id: groups.nails_other,
  group: { id: groups.nails_other, name: { en: 'Other', ua: 'Інше' } },
  suggestion: { id: laser.id, kind: 'GROUP', name: laser.name, status, reason },
});

export const week = [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: '10:00', end: '18:00' }));
export const anna: StaffEmployee = {
  id: id(21),
  business_id: business.id,
  user_id: user.id,
  first_name: 'Anna',
  last_name: 'Koval',
  position: null,
  role: 'OWNER',
  phone: null,
  email: null,
  start_date: null,
  bookable: true,
  is_active: true,
  procedure_ids: [],
  weekly_hours: [],
  invite: null,
};
export const olha: StaffEmployee = {
  ...anna,
  id: id(22),
  user_id: null,
  first_name: 'Olha',
  last_name: 'Bila',
  position: 'Stylist',
  role: 'EMPLOYEE',
  phone: '+380501112233',
  email: 'olha@example.com',
  start_date: '2026-01-15',
  weekly_hours: week,
};
export const ira: StaffEmployee = {
  ...olha,
  id: id(23),
  first_name: 'Ira',
  last_name: 'Chorna',
  position: 'stylist',
  is_active: false,
};

/** Answers of the pages of a business with these procedures and employees. */
export function staffAnswers({
  current = business,
  procedures = [french, haircut],
  employees = [anna, ira, olha],
}: {
  current?: typeof business;
  procedures?: StaffProcedure[];
  employees?: StaffEmployee[];
} = {}): Record<string, unknown> {
  const url = `/businesses/${current.id}`;
  const each = (path: string, items: { id: string }[]) =>
    Object.fromEntries(items.map((item) => [`${url}/${path}/${item.id}`, item]));
  return {
    ...answers(current),
    '/catalog': tree,
    [`${url}/procedures`]: procedures,
    [`${url}/employees`]: employees,
    ...each('procedures', procedures),
    ...each('employees', employees),
  };
}
