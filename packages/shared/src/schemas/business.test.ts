import { describe, expect, it } from 'vitest';
import sample from '../../fixtures/sample-business.json';
import { canTransitionBusinessStatus, isWithinBookingWindow } from '../rules/business';
import { expectValid, ID, ID2, issues, NOW } from '../test/helpers';
import {
  BUSINESS_STATUSES,
  BusinessSchema,
  CreateBusinessSchema,
  CreateModerationEventSchema,
  SetWorkingHoursSchema,
  UpdateBusinessSchema,
} from './business';
import { PublicBusinessSchema } from './business-details';

describe('businesses', () => {
  it('applies defaults', () => {
    expect(CreateBusinessSchema.parse(sample)).toMatchObject({
      currency: 'UAH',
      timezone: 'Europe/Kyiv',
      booking_min_lead_minutes: 60,
      booking_max_horizon_days: 60,
    });
  });

  it.each([
    ['slug', { slug: 'Nails By Anna!' }],
    ['currency', { currency: 'USD' }],
    ['timezone', { timezone: 'Mars/Base' }],
    ['phones.0.number', { phones: [{ number: '12345' }] }],
    ['social_links.instagram', { social_links: { instagram: 'instagram.com/anna' } }],
    ['social_links.website', { social_links: { website: 'javascript:alert(1)' } }],
    ['booking_min_lead_minutes', { booking_min_lead_minutes: -1 }],
    ['booking_max_horizon_days', { booking_max_horizon_days: 400 }],
    ['booking_max_horizon_days', { booking_max_horizon_days: 0 }],
  ])('rejects an invalid %s', (path, extra) => {
    expect(issues(CreateBusinessSchema, { ...sample, ...extra })).toEqual([path]);
  });

  it('updates editable fields only, without injecting defaults', () => {
    expect(UpdateBusinessSchema.parse({ description: 'New' })).toEqual({ description: 'New' });
    for (const field of ['type', 'owner_id', 'status', 'currency', 'rating_avg', 'reviews_count']) {
      expect(UpdateBusinessSchema.safeParse({ [field]: 1 }).success, field).toBe(false);
    }
  });

  it('reads one-decimal ratings and hides the owner from clients', () => {
    const business = {
      ...CreateBusinessSchema.parse(sample),
      id: ID,
      owner_id: ID2,
      description: null,
      status: 'PUBLISHED',
      rating_avg: 4.3,
      reviews_count: 3,
      created_at: NOW,
      updated_at: NOW,
    };
    expectValid(BusinessSchema, business);
    expect(issues(BusinessSchema, { ...business, rating_avg: 4.35 })).toEqual(['rating_avg']);
    expect(PublicBusinessSchema.parse(business)).not.toHaveProperty('owner_id');
  });
});

describe('business status', () => {
  it('allows exactly the six transitions', () => {
    const allowed = BUSINESS_STATUSES.flatMap((from) =>
      BUSINESS_STATUSES.filter((to) => canTransitionBusinessStatus(from, to)).map(
        (to) => `${from}→${to}`,
      ),
    );
    expect(allowed.sort()).toEqual([
      'DRAFT→PENDING_REVIEW',
      'HIDDEN→PUBLISHED',
      'PENDING_REVIEW→PUBLISHED',
      'PENDING_REVIEW→REJECTED',
      'PUBLISHED→HIDDEN',
      'REJECTED→PENDING_REVIEW',
    ]);
    expect(canTransitionBusinessStatus('DRAFT', 'PUBLISHED')).toBe(false);
  });

  it('requires a reason for REJECT and HIDE', () => {
    for (const action of ['REJECT', 'HIDE']) {
      expect(issues(CreateModerationEventSchema, { action })).toEqual(['reason']);
      expectValid(CreateModerationEventSchema, { action, reason: 'Spam' });
    }
    expectValid(CreateModerationEventSchema, { action: 'APPROVE' });
  });
});

describe('booking window', () => {
  const now = new Date(NOW);
  const inMinutes = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
  const settings = { booking_min_lead_minutes: 60, booking_max_horizon_days: 60 };

  it('rejects starts that are too soon or too far ahead', () => {
    expect(isWithinBookingWindow(inMinutes(30), settings, now)).toBe(false);
    expect(isWithinBookingWindow(inMinutes(60), settings, now)).toBe(true);
    expect(isWithinBookingWindow(inMinutes(60 * 24 * 90), settings, now)).toBe(false);
  });
});

describe('working hours', () => {
  const day = { weekday: 1, opens_at: '09:00', closes_at: '18:00' };

  it('needs no times on a closed day', () => {
    expectValid(SetWorkingHoursSchema, { days: [day, { weekday: 7, is_closed: true }] });
    expect(issues(SetWorkingHoursSchema, { days: [{ weekday: 7 }] })).toEqual([
      'days.0.opens_at',
      'days.0.closes_at',
    ]);
  });
  it('rejects inverted hours', () => {
    const inverted = { weekday: 1, opens_at: '18:00', closes_at: '09:00' };
    expect(issues(SetWorkingHoursSchema, { days: [inverted] })).toEqual(['days.0.closes_at']);
  });
  it('rejects a duplicate weekday', () => {
    expect(issues(SetWorkingHoursSchema, { days: [day, day] })).toEqual(['days.1.weekday']);
  });
});
