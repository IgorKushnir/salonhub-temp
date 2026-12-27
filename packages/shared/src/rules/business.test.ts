import { describe, expect, it } from 'vitest';
import { BUSINESS_STATUSES } from '../schemas/business';
import { ID, ID2 } from '../test/helpers';
import {
  canSubmitForReview,
  isHiddenByAdmin,
  needsNewReview,
  REVIEWED_BUSINESS_FIELDS,
} from './business';

const before = { name: 'Anna', description: 'Text', category_id: ID } as const;
const changed = { name: 'Olha', description: 'Other', category_id: ID2 };

describe('needsNewReview', () => {
  it.each(BUSINESS_STATUSES)('counts changes only of a public business: %s', (status) => {
    for (const field of REVIEWED_BUSINESS_FIELDS) {
      expect(needsNewReview({ ...before, status }, { [field]: changed[field] }), field).toBe(
        status === 'PUBLISHED',
      );
    }
    expect(needsNewReview({ ...before, status }, before)).toBe(false);
  });

  it.each([
    ['nothing', {}, false],
    ['fields that are not sent', { name: undefined, description: undefined }, false],
    ['the same values', { name: 'Anna', description: 'Text' }, false],
    ['a removed description', { description: null }, true],
    ['one of several', { name: 'Anna', category_id: ID2 }, true],
  ])('for %s', (_, changes, expected) => {
    expect(needsNewReview({ ...before, status: 'PUBLISHED' }, changes)).toBe(expected);
  });

  it('tells an empty description from a new one', () => {
    const empty = { ...before, description: null, status: 'PUBLISHED' as const };
    expect(needsNewReview(empty, { description: null })).toBe(false);
    expect(needsNewReview(empty, { description: 'Text' })).toBe(true);
  });
});

it('lets the owner send only a draft or a rejected business', () => {
  expect(BUSINESS_STATUSES.filter(canSubmitForReview)).toEqual(['DRAFT', 'REJECTED']);
});

it('knows a business that an admin has hidden', () => {
  expect(isHiddenByAdmin('HIDDEN', 'HIDE')).toBe(true);
  // Hidden by its owner after an approval, or shown again by an admin before.
  for (const action of ['APPROVE', 'UNHIDE', undefined] as const) {
    expect(isHiddenByAdmin('HIDDEN', action)).toBe(false);
  }
  expect(isHiddenByAdmin('PUBLISHED', 'HIDE')).toBe(false);
});
