'use client';

import type { MyReview } from '@salonhub/shared';
import { EmptyState, Rating } from '@salonhub/shared/components';
import { useMyReviewsQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { LoadFailed } from '@/components/LoadFailed';
import { RequireSignIn } from '@/components/RequireSignIn';
import { MoreButton } from '@/components/Visits/MoreButton';
import { Link } from '@/i18n/navigation';
import { useInstantText } from '@/lib/instant-text';
import { fullName } from '@/lib/person-name';

/** The reviews the signed-in client wrote, with the replies to them. */
export function MyReviews() {
  return (
    <RequireSignIn>
      <Reviews />
    </RequireSignIn>
  );
}

function Reviews() {
  const t = useTranslations('my_reviews');
  const list = useMyReviewsQuery();
  const items = list.data && [
    ...new Map(
      list.data.pages.flatMap((page) => page.items).map((review) => [review.id, review]),
    ).values(),
  ];

  if (!items) return list.isError ? <LoadFailed onRetry={() => void list.refetch()} /> : null;
  if (!items.length) {
    // A review is written from a past visit.
    return (
      <EmptyState actions={<Link href="/visits">{t('visits')}</Link>}>{t('empty')}</EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {items.map((review) => (
          <li key={review.id}>
            <Review review={review} />
          </li>
        ))}
      </ul>
      <MoreButton list={list} />
    </div>
  );
}

function Review({ review }: { review: MyReview }) {
  const t = useTranslations('my_reviews');
  const tVisits = useTranslations('visits');
  const tRating = useTranslations('rating');
  const { business } = review;
  const when = useInstantText(business.timezone)(review.visit_starts_at);
  return (
    <article className="flex flex-col gap-2 rounded-xl border border-border bg-white p-4 break-words">
      <h2 className="m-0 text-base font-semibold">
        {business.slug ? (
          <Link href={{ pathname: '/business/[slug]', params: { slug: business.slug } }}>
            {business.name}
          </Link>
        ) : (
          business.name
        )}
      </h2>
      <p className="m-0 text-sm text-text-secondary">
        {review.procedure.name} · {tVisits('employee', { name: fullName(review.employee) })}
      </p>
      <p className="m-0 text-sm text-text-secondary">{t('visit', { date: when })}</p>
      <span className="flex flex-wrap items-center gap-2 text-sm">
        <Rating value={review.rating} label={tRating('stars', { rating: review.rating })} />
        {review.status === 'HIDDEN' ? (
          <span className="text-text-secondary">{tVisits('not_published')}</span>
        ) : null}
      </span>
      {review.text ? <p className="m-0 whitespace-pre-line">{review.text}</p> : null}
      {review.reply_text ? (
        <div className="rounded-lg bg-surface-muted p-4">
          <p className="m-0 text-sm font-semibold">{tVisits('reply')}</p>
          <p className="m-0 whitespace-pre-line">{review.reply_text}</p>
        </div>
      ) : null}
    </article>
  );
}
