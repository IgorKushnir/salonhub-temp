import { describe, expect, it } from 'vitest';
import { recalculateRating } from '../rules/review';
import { expectValid, ID, issues } from '../test/helpers';
import { CreateFavoriteSchema } from './favorite';
import { CreateReviewSchema, ModerateReviewSchema, ReplyToReviewSchema } from './review';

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

describe('favorites', () => {
  it('takes only a business', () => {
    expectValid(CreateFavoriteSchema, { business_id: ID });
    expect(CreateFavoriteSchema.safeParse({ business_id: ID, user_id: ID }).success).toBe(false);
  });
});
