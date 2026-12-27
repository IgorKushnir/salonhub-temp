'use client';

import {
  canSubmitForReview,
  isHiddenByAdmin,
  type OwnedBusinessDetails,
  type ReviewRequirement,
} from '@salonhub/shared';
import { Badge, Button, ConfirmModal, Notice, Typography } from '@salonhub/shared/components';
import {
  useHideBusinessMutation,
  useShowBusinessMutation,
  useSubmitBusinessMutation,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '@/i18n/navigation';
import { useErrorMessage } from '@/lib/form-errors';
import { useInstantText } from '@/lib/instant-text';
import { STATUS_TONES } from '@/lib/status-tones';

const SECTIONS = {
  location: '/businesses/[business_id]/location',
  working_hours: '/businesses/[business_id]/working-hours',
  active_procedure: '/businesses/[business_id]/procedures',
} as const satisfies Record<ReviewRequirement, string>;

/** Whether clients can see the business, and what the owner can do about it. */
export function BusinessApproval({ business }: { business: OwnedBusinessDetails }) {
  const t = useTranslations('business_approval');
  const tBusiness = useTranslations('business');
  const submit = useSubmitBusinessMutation(business.id);
  const show = useShowBusinessMutation(business.id);
  const hide = useHideBusinessMutation(business.id);
  const [confirming, setConfirming] = useState(false);
  const errorMessage = useErrorMessage();
  const instant = useInstantText(business.timezone);
  const { id, slug, status, my_role, submitted_at, latest_decision, missing_for_review } = business;
  const isOwner = my_role === 'OWNER';
  const hiddenByAdmin = isHiddenByAdmin(status, latest_decision?.action);
  const canBeShown = status === 'HIDDEN' && !hiddenByAdmin;

  const canBeSent = canSubmitForReview(status);
  // Also while it waits: without these parts it cannot be approved.
  const missing = canBeSent || canBeShown || status === 'PENDING_REVIEW' ? missing_for_review : [];
  const reason = status === 'REJECTED' || hiddenByAdmin ? latest_decision?.reason : null;

  return (
    <section
      aria-label={t('title')}
      className="flex min-w-0 flex-col gap-4 rounded-xl border border-border p-6 break-words"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography variant="title-m" as="h2">
          {t('title')}
        </Typography>
        <Badge tone={STATUS_TONES[status]}>{tBusiness(`status.${status}`)}</Badge>
      </div>
      <p className="m-0">{t(hiddenByAdmin ? 'hidden_by_admin' : `text.${status}`)}</p>
      {status === 'PENDING_REVIEW' && submitted_at ? (
        <p className="m-0">{t('since', { date: instant(submitted_at) })}</p>
      ) : null}
      {reason ? <p className="m-0 whitespace-pre-line">{t('reason', { reason })}</p> : null}
      {canBeShown && business.has_unapproved_changes ? (
        <p className="m-0">{t('unapproved_changes')}</p>
      ) : null}
      {missing.length ? (
        <div>
          <p className="m-0">{t(canBeShown ? 'missing_to_show' : 'missing')}</p>
          <ul className="m-0 pl-6">
            {missing.map((part) => (
              <li key={part}>
                {/* Employees cannot open these pages or change anything on them. */}
                {my_role === 'EMPLOYEE' ? (
                  tBusiness(`missing.${part}`)
                ) : (
                  <Link href={{ pathname: SECTIONS[part], params: { business_id: id } }}>
                    {tBusiness(`missing.${part}`)}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {status === 'PUBLISHED' ? (
        <Link href={{ pathname: '/business/[slug]', params: { slug } }}>{t('public_page')}</Link>
      ) : null}
      <Notice tone="error">{errorMessage(submit.error ?? show.error ?? hide.error)}</Notice>
      {canBeSent && isOwner ? (
        <Button
          size="l"
          full
          disabled={missing.length > 0 || submit.isPending}
          onClick={() => submit.mutate()}
        >
          {t(status === 'DRAFT' ? 'send' : 'send_again')}
        </Button>
      ) : null}
      {canBeShown && isOwner ? (
        <Button
          size="l"
          full
          disabled={missing.length > 0 || show.isPending}
          onClick={() => {
            hide.reset();
            show.mutate();
          }}
        >
          {t('show')}
        </Button>
      ) : null}
      {status === 'PUBLISHED' && isOwner ? (
        <Button size="l" full variant="primary-outline" onClick={() => setConfirming(true)}>
          {t('hide')}
        </Button>
      ) : null}
      <ConfirmModal
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          show.reset();
          hide.mutate(undefined, { onSettled: () => setConfirming(false) });
        }}
        title={t('hide_title')}
        description={t('hide_text')}
        confirmLabel={t('hide_confirm')}
        cancelLabel={tBusiness('cancel')}
        closeLabel={tBusiness('close')}
        loading={hide.isPending}
      />
    </section>
  );
}
