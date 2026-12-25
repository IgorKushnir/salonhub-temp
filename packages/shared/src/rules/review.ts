/** Average (one decimal) and count of the published ratings. */
export function recalculateRating(ratings: number[]) {
  const reviews_count = ratings.length;
  const sum = ratings.reduce((total, rating) => total + rating, 0);
  const rating_avg = reviews_count ? Math.round((sum * 10) / reviews_count) / 10 : 0;
  return { rating_avg, reviews_count };
}
