'use client';

import type { OwnedBusinessDetails } from '@salonhub/shared';
import { Notice, Rating, Tabs } from '@salonhub/shared/components';
import { useManagedReviewsQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { BusinessSection } from '@/components/BusinessSection';
import { LoadFailed } from '@/components/LoadFailed';
import { MoreButton } from '@/components/Visits/MoreButton';
import { useRatingText } from '@/lib/rating-text';
import { ReviewItem } from './ReviewItem';

type Filter = 'all' | 'unanswered';

/** The reviews of a business, for its owner and managers to read and answer. */
export function BusinessReviewList({ business_id }: { business_id: string }) {
  return (
    <BusinessSection business_id={business_id} back="business" managersOnly>
      {(business) => <Filtered key={business.id} business={business} />}
    </BusinessSection>
  );
}

function Filtered({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_reviews');
  const [filter, setFilter] = useState<Filter>('all');
  // A list stays once it was opened, so a half-typed reply is not lost with the other filter.
  const [opened, setOpened] = useState<Filter[]>(['all']);
  const rating = useRatingText()(business);
  return (
    <>
      {rating ? (
        <span className="flex items-center justify-center gap-2">
          <Rating value={rating.value} label={rating.label} />
          {rating.text}
        </span>
      ) : null}
      <Tabs
        aria-label={t('filter')}
        value={filter}
        onChange={(next) => {
          setFilter(next);
          if (!opened.includes(next)) setOpened([...opened, next]);
        }}
        tabs={(['all', 'unanswered'] as const).map((key) => ({
          key,
          label: t(key),
          content: opened.includes(key) ? <Reviews business={business} filter={key} /> : null,
        }))}
      />
    </>
  );
}

function Reviews({ business, filter }: { business: OwnedBusinessDetails; filter: Filter }) {
  const t = useTranslations('business_reviews');
  const list = useManagedReviewsQuery(business.id, filter === 'unanswered');
  // A new review moves the others to the next page, so one can come twice.
  const items = list.data && [
    ...new Map(
      list.data.pages.flatMap((page) => page.items).map((review) => [review.id, review]),
    ).values(),
  ];

  if (!items) return list.isError ? <LoadFailed onRetry={() => void list.refetch()} /> : null;
  if (!items.length) {
    return (
      <div className="flex justify-center">
        <Notice>{t(filter === 'unanswered' ? 'all_answered' : 'empty')}</Notice>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ul aria-label={t('list')} className="m-0 flex list-none flex-col gap-4 p-0">
        {items.map((review) => (
          <li key={review.id}>
            <ReviewItem business={business} review={review} />
          </li>
        ))}
      </ul>
      <MoreButton list={list} />
    </div>
  );
}
