'use client';

import { htmlLang } from '@salonhub/internationalization';
import type { Paginated, PublicBusinessDetails, PublicReview } from '@salonhub/shared';
import { Avatar, Button, Notice, Rating, Typography } from '@salonhub/shared/components';
import { useBusinessReviewsQuery } from '@salonhub/shared/queries';
import type { InfiniteData } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useId } from 'react';
import { fullName } from '@/lib/person-name';
import { useRatingText } from '@/lib/rating-text';

export type FirstReviews = InfiniteData<Paginated<PublicReview>, number>;

export interface BusinessReviewsProps {
  business: Pick<PublicBusinessDetails, 'slug' | 'timezone' | 'rating_avg' | 'reviews_count'>;
  /** Loaded by the server. */
  first: FirstReviews;
}

/** The rating and the reviews, the newest first. Absent while there are none. */
export function BusinessReviews({ business, first }: BusinessReviewsProps) {
  const t = useTranslations('public_business');
  const tBusiness = useTranslations('business');
  const id = useId();
  const rating = useRatingText()(business);
  const query = useBusinessReviewsQuery(business.slug, first);
  // A new review moves the others to the next page, so one can come twice.
  const reviews = [
    ...new Map(
      query.data.pages.flatMap(({ items }) => items).map((review) => [review.id, review]),
    ).values(),
  ];
  if (!rating || !reviews.length) return null;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <Typography variant="title-l" id={id}>
        {t('reviews')}
      </Typography>
      <span className="flex items-center gap-2">
        <Rating value={rating.value} label={rating.label} />
        {rating.text}
      </span>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {reviews.map((review) => (
          <li key={review.id}>
            <Review review={review} timezone={business.timezone} />
          </li>
        ))}
      </ul>
      {query.isFetchNextPageError ? <Notice tone="error">{t('reviews_failed')}</Notice> : null}
      {query.hasNextPage ? (
        <Button
          variant="primary-outline"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchNextPageError ? tBusiness('retry') : t('more_reviews')}
        </Button>
      ) : null}
    </section>
  );
}

function Review({ review, timezone }: { review: PublicReview; timezone: string }) {
  const t = useTranslations('public_business');
  const tRating = useTranslations('rating');
  // In the zone of the business, so that the server and the browser write the same date.
  const date = new Intl.DateTimeFormat(htmlLang[useLocale()], {
    dateStyle: 'long',
    timeZone: timezone,
  }).format(new Date(review.created_at));
  const author = review.author && fullName(review.author);
  return (
    <article className="flex flex-col gap-2 rounded-xl bg-white p-4">
      <div className="flex flex-wrap items-start gap-3">
        <Avatar name={author || t('deleted_user')} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold break-words">{author || t('deleted_user')}</span>
          <time dateTime={review.created_at} className="text-sm text-text-secondary">
            {date}
          </time>
        </div>
        <Rating value={review.rating} label={tRating('stars', { rating: review.rating })} />
      </div>
      {review.text ? <p className="m-0 break-words whitespace-pre-line">{review.text}</p> : null}
      <p className="m-0 text-sm break-words text-text-secondary">{review.procedure.name}</p>
      <p className="m-0 text-sm text-text-secondary">
        {t('review_employee', { name: fullName(review.employee) })}
      </p>
      {review.reply_text ? (
        <div className="rounded-lg bg-surface-muted p-4">
          <p className="m-0 text-sm font-semibold">{t('reply')}</p>
          <p className="m-0 break-words whitespace-pre-line">{review.reply_text}</p>
        </div>
      ) : null}
    </article>
  );
}
