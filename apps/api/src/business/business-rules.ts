import {
  type BusinessStatus,
  canTransitionBusinessStatus,
  MODERATION_TRANSITIONS,
  type ModerationAction,
} from '@salonhub/shared';
import { conflict, unprocessable } from '../common/errors';

export function assertStatusTransition(from: BusinessStatus, to: BusinessStatus): void {
  if (!canTransitionBusinessStatus(from, to)) {
    throw conflict('ILLEGAL_STATUS_TRANSITION', `A business cannot go from ${from} to ${to}`);
  }
}

/** Returns the new status, or refuses an action that does not fit the current one. */
export function applyModeration(from: BusinessStatus, action: ModerationAction): BusinessStatus {
  const transition = MODERATION_TRANSITIONS[action];
  if (transition.from !== from) {
    throw conflict('ILLEGAL_STATUS_TRANSITION', `${action} is not allowed for a ${from} business`);
  }
  return transition.to;
}

/** What a business needs before it can be reviewed. The error names everything missing. */
export function assertReadyForReview(has: {
  location: boolean;
  working_hours: boolean;
  active_procedure: boolean;
}): void {
  const missing = Object.entries(has).flatMap(([name, present]) => (present ? [] : [name]));
  if (missing.length) {
    throw unprocessable('NOT_READY_FOR_REVIEW', `Missing: ${missing.join(', ')}`, { missing });
  }
}
