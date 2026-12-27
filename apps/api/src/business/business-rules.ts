import {
  type BusinessStatus,
  MODERATION_TRANSITIONS,
  type ModerationAction,
  REVIEW_REQUIREMENTS,
  type ReviewRequirement,
} from '@salonhub/shared';
import { conflict, unprocessable } from '../common/errors';

/** Returns the new status, or refuses an action that does not fit the current one. */
export function applyModeration(from: BusinessStatus, action: ModerationAction): BusinessStatus {
  const transition = MODERATION_TRANSITIONS[action];
  if (transition.from !== from) {
    throw conflict('ILLEGAL_STATUS_TRANSITION', `${action} is not allowed for a ${from} business`);
  }
  return transition.to;
}

/** What a business still needs before it can be approved. The pages show the same list. */
export const missingForReview = (has: Record<ReviewRequirement, boolean>): ReviewRequirement[] =>
  REVIEW_REQUIREMENTS.filter((name) => !has[name]);

/** The error names everything missing. */
export function assertReadyForReview(missing: ReviewRequirement[]): void {
  if (missing.length) {
    throw unprocessable('NOT_READY_FOR_REVIEW', `Missing: ${missing.join(', ')}`, { missing });
  }
}
