import { describe, expect, it } from 'vitest';
import { canDeleteReply, canReview, isPopular, recalculateRating } from '../rules/review';
import { expectValid, ID, issues } from '../test/helpers';
import {
  BusinessReviewQuerySchema,
  CreateReviewSchema,
  ModerateReviewSchema,
  ReplyToReviewSchema,
  VisitQuerySchema,
} from './review';

describe('reviews', () => {
  const review = { appointment_id: ID, rating: 5 };

  it('bounds the rating and the text', () => {
    expectValid(CreateReviewSchema, { ...review, text: 'a'.repeat(2000) });
    expect(issues(CreateReviewSchema, { ...review, rating: 0 })).toEqual(['rating']);
    expect(issues(CreateReviewSchema, { ...review, rating: 6 })).toEqual(['rating']);
    expect(issues(CreateReviewSchema, { ...review, text: 'a'.repeat(2001) })).toEqual(['text']);
    expect(issues(ReplyToReviewSchema, { reply_text: 'a'.repeat(2001) })).toEqual(['reply_text']);
  });
  it('requires a reason to hide', () => {
    expect(issues(ModerateReviewSchema, { status: 'HIDDEN' })).toEqual(['reason']);
    expectValid(ModerateReviewSchema, { status: 'PUBLISHED' });
  });
  it('recalculates the rating', () => {
    expect(recalculateRating([3, 5])).toEqual({ rating_avg: 4, reviews_count: 2 });
    expect(recalculateRating([5, 4, 4])).toEqual({ rating_avg: 4.3, reviews_count: 3 });
    expect(recalculateRating([])).toEqual({ rating_avg: 0, reviews_count: 0 });
  });
});

it('calls a business popular only with good reviews', () => {
  expect(isPopular({ rating_avg: 4, reviews_count: 1 })).toBe(true);
  expect(isPopular({ rating_avg: 3.9, reviews_count: 90 })).toBe(false);
  expect(isPopular({ rating_avg: 0, reviews_count: 0 })).toBe(false);
});

describe('canReview', () => {
  const now = new Date('2026-03-10T12:00:00Z');
  const ended = (hours: number) => new Date(now.getTime() - hours * 3_600_000);

  it('allows a completed visit at once', () => {
    expect(canReview({ status: 'COMPLETED', ends_at: ended(0) }, now)).toBe(true);
  });
  it('allows an unmarked visit 24 hours after its end', () => {
    expect(canReview({ status: 'SCHEDULED', ends_at: ended(25) }, now)).toBe(true);
    expect(canReview({ status: 'SCHEDULED', ends_at: ended(24) }, now)).toBe(true);
    expect(canReview({ status: 'SCHEDULED', ends_at: ended(23.9) }, now)).toBe(false);
    expect(canReview({ status: 'SCHEDULED', ends_at: ended(-1) }, now)).toBe(false);
  });
  it('refuses a visit that did not happen', () => {
    for (const status of ['CANCELLED', 'NO_SHOW'] as const) {
      expect(canReview({ status, ends_at: ended(48) }, now)).toBe(false);
    }
  });
});

it('lets a reply be deleted for 30 days', () => {
  const posted = new Date('2026-03-01T00:00:00Z');
  expect(canDeleteReply(posted, new Date('2026-03-31T00:00:00Z'))).toBe(true);
  expect(canDeleteReply(posted, new Date('2026-04-01T00:00:00Z'))).toBe(false);
});

it('reads the queries of visits and reviews from an address', () => {
  expect(VisitQuerySchema.parse({})).toMatchObject({ period: 'upcoming', page: 1 });
  expect(issues(VisitQuerySchema, { period: 'all' })).toEqual(['period']);
  expect(BusinessReviewQuerySchema.parse({ unanswered: 'true' }).unanswered).toBe(true);
  expect(BusinessReviewQuerySchema.parse({}).unanswered).toBe(false);
});
