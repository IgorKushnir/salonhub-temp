import { describe, expect, it } from 'vitest';
import { assertCanReview } from './review.service';

describe('assertCanReview', () => {
  const now = new Date('2026-03-10T12:00:00Z');
  const visit = {
    source: 'ONLINE' as const,
    created_by: 'u1',
    status: 'COMPLETED' as const,
    ends_at: new Date('2026-03-02T11:00:00Z'),
  };

  it('allows the account that booked the visit', () => {
    expect(() => assertCanReview('u1', visit, now)).not.toThrow();
    expect(() => assertCanReview('u2', visit, now)).toThrow('not your');
    expect(() => assertCanReview('u1', { ...visit, created_by: null }, now)).toThrow('not your');
  });

  it('refuses a visit that staff entered', () => {
    expect(() => assertCanReview('u1', { ...visit, source: 'MANUAL' }, now)).toThrow('not your');
  });

  it('refuses a visit that did not take place', () => {
    expect(() => assertCanReview('u1', { ...visit, status: 'NO_SHOW' }, now)).toThrow('reviewed');
    const soon = { ...visit, status: 'SCHEDULED' as const, ends_at: now };
    expect(() => assertCanReview('u1', soon, now)).toThrow('reviewed');
  });
});
