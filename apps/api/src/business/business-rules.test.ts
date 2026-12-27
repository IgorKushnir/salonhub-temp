import { describe, expect, it } from 'vitest';
import { ModerationEvent } from '../database/entities';
import { applyModeration, assertReadyForReview, missingForReview } from './business-rules';

describe('business rules', () => {
  it('maps admin actions to statuses', () => {
    expect(applyModeration('PENDING_REVIEW', 'APPROVE')).toBe('PUBLISHED');
    expect(applyModeration('HIDDEN', 'UNHIDE')).toBe('PUBLISHED');
    expect(() => applyModeration('DRAFT', 'APPROVE')).toThrow('not allowed');
    // Both lead to PUBLISHED, but only from their own status.
    expect(() => applyModeration('HIDDEN', 'APPROVE')).toThrow('not allowed');
  });

  it.each(['location', 'working_hours', 'active_procedure'] as const)(
    'requires %s for review',
    (missing) => {
      const has = { location: true, working_hours: true, active_procedure: true };
      expect(() => assertReadyForReview(missingForReview(has))).not.toThrow();
      const found = missingForReview({ ...has, [missing]: false });
      expect(found).toEqual([missing]);
      expect(() => assertReadyForReview(found)).toThrow(`Missing: ${missing}`);
    },
  );

  it('refuses to change moderation events', () => {
    expect(() => new ModerationEvent().refuseChange()).toThrow('cannot be changed');
  });
});
