'use client';

import type { BusinessReview, OwnedBusinessDetails } from '@salonhub/shared';
import { Button, ConfirmModal, Rating } from '@salonhub/shared/components';
import { useDeleteReplyMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useInstantText } from '@/lib/instant-text';
import { fullName } from '@/lib/person-name';
import { ReplyForm } from './ReplyForm';

/** One review with its reply, or the way to write one. */
export function ReviewItem({
  business,
  review,
}: {
  business: OwnedBusinessDetails;
  review: BusinessReview;
}) {
  const t = useTranslations('business_reviews');
  const tRating = useTranslations('rating');
  const instant = useInstantText(business.timezone);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const remove = useDeleteReplyMutation(business.id, review.id);
  const hidden = review.status === 'HIDDEN';
  const author = review.author && fullName(review.author);

  return (
    <article className="flex flex-col gap-2 rounded-xl border border-border bg-white p-4 break-words">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-semibold">{author || t('deleted_user')}</span>
        <Rating value={review.rating} label={tRating('stars', { rating: review.rating })} />
        <time dateTime={review.created_at} className="text-sm text-text-secondary">
          {instant(review.created_at)}
        </time>
      </div>
      {hidden ? <p className="m-0 text-sm font-semibold text-danger">{t('hidden')}</p> : null}
      {review.text ? <p className="m-0 whitespace-pre-line">{review.text}</p> : null}
      <p className="m-0 text-sm text-text-secondary">
        {t('visit', { date: instant(review.visit_starts_at) })} · {review.procedure.name} ·{' '}
        {t('employee', { name: fullName(review.employee) })}
      </p>

      {editing ? (
        <ReplyForm business_id={business.id} review={review} onDone={() => setEditing(false)} />
      ) : (
        <>
          {review.reply_text ? (
            <div className="rounded-lg bg-surface-muted p-4">
              <p className="m-0 text-sm font-semibold">{t('reply')}</p>
              <p className="m-0 whitespace-pre-line">{review.reply_text}</p>
              {review.replied_at ? (
                <p className="m-0 text-xs text-text-secondary">{instant(review.replied_at)}</p>
              ) : null}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {hidden ? null : (
              <Button variant="primary-outline" onClick={() => setEditing(true)}>
                {t(review.reply_text ? 'edit' : 'write')}
              </Button>
            )}
            {review.can_delete_reply ? (
              <Button variant="destructive-outline" onClick={() => setDeleting(true)}>
                {t('delete')}
              </Button>
            ) : null}
          </div>
        </>
      )}
      <ConfirmModal
        open={deleting}
        onClose={() => setDeleting(false)}
        onConfirm={() => remove.mutate(undefined, { onSettled: () => setDeleting(false) })}
        title={t('delete_title')}
        description={t('delete_text')}
        confirmLabel={t('delete_confirm')}
        cancelLabel={t('cancel')}
        closeLabel={t('close')}
        destructive
        loading={remove.isPending}
      />
    </article>
  );
}
