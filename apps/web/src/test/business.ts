import type { CatalogTree, OwnedBusinessDetails, WorkingHour } from '@salonhub/shared';
import type { Mock } from 'vitest';
import { user } from './render';

export const category_id = '5a1c3e57-9d0b-4c2e-8f41-6b7a8c9d0e1f';
export const catalog: CatalogTree = [
  { id: category_id, slug: 'nails', name: 'Nail services', groups: [] },
  { id: '6b2d4f68-0e1c-4d3f-9a52-7c8b9d0e1f2a', slug: 'hair', name: 'Hair', groups: [] },
];

export const business: OwnedBusinessDetails = {
  id: '7c3e5a79-1f2d-4e4a-8b63-8d9c0e1f2a3b',
  owner_id: '3f2b8c1e-5d47-4a9b-8c6d-1e2f3a4b5c6d',
  type: 'SALON',
  name: 'Nails by Anna',
  my_role: 'OWNER',
  slug: 'nails-by-anna',
  description: null,
  category_id,
  status: 'DRAFT',
  currency: 'UAH',
  timezone: 'Europe/Kyiv',
  phones: [],
  social_links: {},
  booking_min_lead_minutes: 60,
  booking_max_horizon_days: 60,
  rating_avg: 0,
  reviews_count: 0,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  location: null,
  working_hours: [],
  submitted_at: null,
  missing_for_review: ['location', 'working_hours', 'active_procedure'],
  latest_decision: null,
  has_unapproved_changes: false,
};
export const other: OwnedBusinessDetails = {
  ...business,
  id: '8d4f6b80-2a3e-4f5b-9c74-9e0d1f2a3b4c',
  name: 'Second salon',
  slug: 'second-salon',
};

export const workingHour = (
  weekday: number,
  opens_at: string | null = '09:00',
  closes_at: string | null = '19:00',
): WorkingHour => ({
  id: `9e5a7c91-3b4f-4a6c-8d85-0f1e2a3b4c0${weekday}`,
  business_id: business.id,
  weekday,
  opens_at,
  closes_at,
  is_closed: opens_at === null,
});

/** Answers GET requests by their address, the longest match first. */
export function answer(get: Mock, answers: Record<string, unknown>) {
  get.mockImplementation((url: string) => {
    const key = Object.keys(answers)
      .sort((a, b) => b.length - a.length)
      .find((path) => url.startsWith(path));
    const value = key === undefined ? new Error(`No answer for ${url}`) : answers[key];
    return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
  });
}

export const listOf = (...items: OwnedBusinessDetails[]) => ({
  items,
  total: items.length,
  page: 1,
  page_size: 20,
});

/** Answers of the pages of one business. */
export const answers = (current = business, ...others: OwnedBusinessDetails[]) => ({
  '/catalog': catalog,
  '/businesses/mine': listOf(current, ...others),
  '/businesses/working': [],
  '/users/me': user,
  '/users/me/media': [],
  [`/businesses/${current.id}`]: current,
  [`/businesses/${current.id}/media`]: [],
  [`/businesses/${current.id}/procedures`]: [],
  [`/businesses/${current.id}/employees`]: [],
  [`/businesses/${current.id}/discounts`]: [],
  [`/businesses/${current.id}/reminder-settings`]: { offsets: [], channels: [], copy_to_roles: [] },
  [`/businesses/${current.id}/reminder-channels`]: [],
  [`/businesses/${current.id}/reviews`]: {
    items: [],
    total: 0,
    page: 1,
    page_size: 1,
    unanswered: 0,
  },
  [`/businesses/${current.id}/catalog-suggestions`]: [],
});
