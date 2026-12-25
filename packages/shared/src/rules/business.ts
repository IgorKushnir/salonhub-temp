import type { BusinessStatus, ModerationAction } from '../schemas/business';

export const BUSINESS_STATUS_TRANSITIONS: Record<BusinessStatus, readonly BusinessStatus[]> = {
  DRAFT: ['PENDING_REVIEW'],
  PENDING_REVIEW: ['PUBLISHED', 'REJECTED'],
  REJECTED: ['PENDING_REVIEW'],
  PUBLISHED: ['HIDDEN'],
  HIDDEN: ['PUBLISHED'],
};

export function canTransitionBusinessStatus(from: BusinessStatus, to: BusinessStatus): boolean {
  return BUSINESS_STATUS_TRANSITIONS[from].includes(to);
}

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
