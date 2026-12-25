import { describe, expect, it } from 'vitest';
import { assertCanReview } from './review.service';

describe('assertCanReview', () => {
  it('allows only the person who booked, after the visit', () => {
    const client = { user_id: 'u1' };
    expect(() => assertCanReview('u1', { status: 'COMPLETED' }, client)).not.toThrow();
    expect(() => assertCanReview('u1', { status: 'SCHEDULED' }, client)).toThrow('completed');
    expect(() => assertCanReview('u2', { status: 'COMPLETED' }, client)).toThrow('not your');
    expect(() => assertCanReview('u1', { status: 'COMPLETED' }, { user_id: null })).toThrow();
  });
});
