import { useTranslations } from 'next-intl';

/** The rating of a business in words, or `undefined` without reviews. */
export function useRatingText() {
  const t = useTranslations('rating');
  return (business: { rating_avg: number; reviews_count: number }) => {
    if (!business.reviews_count) return undefined;
    const rating = business.rating_avg.toFixed(1);
    return {
      value: business.rating_avg,
      label: t('stars', { rating }),
      text: `${rating} (${t('count', { count: business.reviews_count })})`,
    };
  };
}
