import type { AppointmentStatus } from '../schemas/appointment';

/** Average (one decimal) and count of the published ratings. */
export function recalculateRating(ratings: number[]) {
  const reviews_count = ratings.length;
  const sum = ratings.reduce((total, rating) => total + rating, 0);
  const rating_avg = reviews_count ? Math.round((sum * 10) / reviews_count) / 10 : 0;
  return { rating_avg, reviews_count };
}

/**
 * The order "popular": every business starts with this many imaginary reviews of this rating. One
 * review of 5.0 then does not beat hundreds with 4.9, and a bad one counts against a business.
 */
export const POPULAR_START = { rating: 4, reviews: 5 };
/** The section "Popular" of the home page. */
export const isPopular = (business: { rating_avg: number; reviews_count: number }): boolean =>
  business.reviews_count > 0 && business.rating_avg >= POPULAR_START.rating;

/** Nobody has to mark a visit: this long after its end it counts as taken place. */
export const REVIEW_AFTER_END_HOURS = 24;
export const REPLY_DELETE_DAYS = 30;
const HOUR_MS = 3_600_000;

/** Whether the visit took place. Who may review it is checked separately. */
export function canReview(
  appointment: { status: AppointmentStatus; ends_at: Date },
  now: Date,
): boolean {
  if (appointment.status === 'COMPLETED') return true;
  return (
    appointment.status === 'SCHEDULED' &&
    now.getTime() - appointment.ends_at.getTime() >= REVIEW_AFTER_END_HOURS * HOUR_MS
  );
}

/** Counted from the first posting, so deleting and posting again does not restart it. */
export const canDeleteReply = (replied_at: Date, now: Date): boolean =>
  now.getTime() - replied_at.getTime() <= REPLY_DELETE_DAYS * 24 * HOUR_MS;
