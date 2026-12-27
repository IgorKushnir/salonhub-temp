'use client';

import type { Locale } from '@salonhub/internationalization';
import { type ClientVisit, formatMoney, localizeName, type VisitPeriod } from '@salonhub/shared';
import { Button, Notice, Rating, Tabs } from '@salonhub/shared/components';
import { useMyVisitsQuery } from '@salonhub/shared/queries';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { RequireSignIn } from '@/components/RequireSignIn';
import { MoreButton } from '@/components/Visits/MoreButton';
import { Link } from '@/i18n/navigation';
import { useInstantText } from '@/lib/instant-text';
import { fullName } from '@/lib/person-name';
import { ReviewDialog } from './ReviewDialog';

/** The visits the signed-in client booked, and their reviews of them. */
export function MyVisits() {
  return (
    <RequireSignIn>
      <Periods />
    </RequireSignIn>
  );
}

function Periods() {
  const t = useTranslations('visits');
  const [period, setPeriod] = useState<VisitPeriod>('upcoming');
  // Kept here, so that the dialog stays when the lists load again.
  const [reviewed, setReviewed] = useState<ClientVisit | null>(null);
  return (
    <>
      <Tabs
        aria-label={t('tabs')}
        value={period}
        onChange={setPeriod}
        tabs={(['upcoming', 'past'] as const).map((key) => ({
          key,
          label: t(key),
          content: <Visits period={key} onReview={setReviewed} />,
        }))}
      />
      {reviewed ? <ReviewDialog visit={reviewed} onClose={() => setReviewed(null)} /> : null}
    </>
  );
}

function Visits({
  period,
  onReview,
}: {
  period: VisitPeriod;
  onReview: (visit: ClientVisit) => void;
}) {
  const t = useTranslations('visits');
  const list = useMyVisitsQuery(period);
  // A visit that ended meanwhile moves the others to the next page, so one can come twice.
  const items = list.data && [
    ...new Map(
      list.data.pages.flatMap((page) => page.items).map((visit) => [visit.id, visit]),
    ).values(),
  ];

  if (!items) return list.isError ? <LoadFailed onRetry={() => void list.refetch()} /> : null;
  if (!items.length) {
    return (
      <div className="flex flex-col items-center gap-4">
        <Notice>{t(`no_${period}`)}</Notice>
        <Link href="/salons">{t('find')}</Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {items.map((visit) => (
          <li key={visit.id}>
            <Visit visit={visit} onReview={() => onReview(visit)} />
          </li>
        ))}
      </ul>
      <MoreButton list={list} />
    </div>
  );
}

function Visit({ visit, onReview }: { visit: ClientVisit; onReview: () => void }) {
  const t = useTranslations('visits');
  const tProcedures = useTranslations('procedures');
  const tRating = useTranslations('rating');
  const { business, review, status } = visit;
  const locale = useLocale() as Locale;
  const when = useInstantText(business.timezone)(visit.starts_at);
  return (
    <article className="flex flex-col gap-2 rounded-xl border border-border p-4 break-words">
      <h2 className="m-0 text-base font-semibold">
        {business.slug ? (
          <Link href={{ pathname: '/business/[slug]', params: { slug: business.slug } }}>
            {business.name}
          </Link>
        ) : (
          business.name
        )}
      </h2>
      {business.location ? (
        <p className="m-0 text-sm text-text-secondary">
          {localizeName(business.location.city.name, locale)}, {business.location.address}
        </p>
      ) : null}
      <p className="m-0">{when}</p>
      <p className="m-0">
        {visit.procedure.name} ·{' '}
        {visit.price ? formatMoney(visit.price, visit.currency) : tProcedures('free')}
      </p>
      <p className="m-0 text-sm text-text-secondary">
        {t('employee', { name: fullName(visit.employee) })}
      </p>
      {status === 'SCHEDULED' ? null : (
        <p className="m-0 text-sm font-semibold">{t(`status.${status}`)}</p>
      )}
      {review ? (
        <div className="flex flex-col gap-2 border-t border-border pt-2">
          <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            {t('your_review')}
            <Rating value={review.rating} label={tRating('stars', { rating: review.rating })} />
            {review.status === 'HIDDEN' ? (
              <span className="font-normal text-text-secondary">{t('not_published')}</span>
            ) : null}
          </span>
          {review.text ? <p className="m-0 whitespace-pre-line">{review.text}</p> : null}
          {review.reply_text ? (
            <div className="rounded-lg bg-surface-muted p-4">
              <p className="m-0 text-sm font-semibold">{t('reply')}</p>
              <p className="m-0 whitespace-pre-line">{review.reply_text}</p>
            </div>
          ) : null}
        </div>
      ) : null}
      {visit.can_review ? (
        <Button variant="primary-outline" className="self-start" onClick={onReview}>
          {t('leave_review')}
        </Button>
      ) : null}
    </article>
  );
}
