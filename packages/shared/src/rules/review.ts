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
