import type { Business, BusinessStatus, ModerationAction } from '../schemas/business';

export const BUSINESS_STATUS_TRANSITIONS: Record<BusinessStatus, readonly BusinessStatus[]> = {
  DRAFT: ['PENDING_REVIEW'],
  PENDING_REVIEW: ['PUBLISHED', 'REJECTED'],
  REJECTED: ['PENDING_REVIEW'],
  PUBLISHED: ['HIDDEN', 'PENDING_REVIEW'],
  HIDDEN: ['PUBLISHED', 'PENDING_REVIEW'],
};

export function canTransitionBusinessStatus(from: BusinessStatus, to: BusinessStatus): boolean {
  return BUSINESS_STATUS_TRANSITIONS[from].includes(to);
}

/**
 * Whether the owner can send the business for approval. A public one also returns to
 * `PENDING_REVIEW`, but only by changing what was approved.
 */
export const canSubmitForReview = (status: BusinessStatus): boolean =>
  status === 'DRAFT' || status === 'REJECTED';

/** The status change each admin action stands for. */
export const MODERATION_TRANSITIONS: Record<
  ModerationAction,
  { from: BusinessStatus; to: BusinessStatus }
> = {
  APPROVE: { from: 'PENDING_REVIEW', to: 'PUBLISHED' },
  REJECT: { from: 'PENDING_REVIEW', to: 'REJECTED' },
  HIDE: { from: 'PUBLISHED', to: 'HIDDEN' },
  UNHIDE: { from: 'HIDDEN', to: 'PUBLISHED' },
};

/** What an admin approves. Everything else of a public business changes without a new approval. */
export const REVIEWED_BUSINESS_FIELDS = ['name', 'description', 'category_id'] as const;
type ReviewedFields = Pick<Business, (typeof REVIEWED_BUSINESS_FIELDS)[number]>;

/** A field that is not sent, or has the same value, does not count. */
export const changesReviewedFields = (
  before: ReviewedFields,
  changes: Partial<ReviewedFields>,
): boolean =>
  REVIEWED_BUSINESS_FIELDS.some(
    (field) => changes[field] !== undefined && changes[field] !== before[field],
  );

/** Whether saving `changes` sends a public business back for approval. */
export const needsNewReview = (
  before: ReviewedFields & { status: BusinessStatus },
  changes: Partial<ReviewedFields>,
): boolean => before.status === 'PUBLISHED' && changesReviewedFields(before, changes);

/**
 * Whether an admin took the business out of public view, so that only an admin can show it again.
 * Actions of the owner are not in the moderation log.
 */
export const isHiddenByAdmin = (
  status: BusinessStatus,
  latest_action: ModerationAction | undefined,
): boolean => status === 'HIDDEN' && latest_action === 'HIDE';

/** Whether an online booking may start at `starts_at`, given the business lead time and horizon. */
export function isWithinBookingWindow(
  starts_at: Date,
  settings: { booking_min_lead_minutes: number; booking_max_horizon_days: number },
  now: Date,
): boolean {
  const ahead = starts_at.getTime() - now.getTime();
  return (
    ahead >= settings.booking_min_lead_minutes * 60_000 &&
    ahead <= settings.booking_max_horizon_days * 86_400_000
  );
}
