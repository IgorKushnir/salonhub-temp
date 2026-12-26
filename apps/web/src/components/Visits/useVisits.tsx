'use client';

import {
  type AppointmentStatus,
  canTransitionAppointmentStatus,
  type OwnedBusinessDetails,
  type StaffAppointment,
} from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { ConfirmModal, type DropdownMenuItem, Notice } from '@salonhub/shared/components';
import { useUpdateAppointmentStatusMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useState } from 'react';
import { useErrorMessage } from '@/lib/form-errors';
import { useNow } from '@/lib/use-now';
import { useVisitText } from '@/lib/visit-text';
import type { KnownClient } from './ClientField';
import { EditVisitDialog, NewVisitDialog } from './VisitDialog';
import type { VisitStart } from './VisitForm';

const RESULTS = ['COMPLETED', 'NO_SHOW', 'CANCELLED'] as const;
export type VisitResult = (typeof RESULTS)[number];

export interface Visits {
  open: (visit: Pick<StaffAppointment, 'id'>) => void;
  /** Opens an empty form, or one that starts with this client or at this place of the calendar. */
  create: (client?: KnownClient, start?: VisitStart) => void;
  /** The menu of a visit. */
  actions: (visit: StaffAppointment) => DropdownMenuItem[];
  /** Dialogs and messages. Render it once on the page. */
  element: ReactNode;
}

/** Everything a page with visits can do with them: create, open, change and finish. */
export function useVisits(business: OwnedBusinessDetails): Visits {
  const t = useTranslations('appointments');
  const tBusiness = useTranslations('business');
  const text = useVisitText(business);
  const errorMessage = useErrorMessage();
  const now = useNow();
  const [dialog, setDialog] = useState<{
    id?: string;
    client?: KnownClient;
    start?: VisitStart;
  } | null>(null);
  const [cancelling, setCancelling] = useState<StaffAppointment | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const change = useUpdateAppointmentStatusMutation(business.id);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 6000);
    return () => clearTimeout(timer);
  }, [message]);

  const show = (next: typeof dialog) => {
    change.reset();
    setMessage(null);
    setDialog(next);
  };
  const finished = (text: string) => {
    setDialog(null);
    setMessage(text);
  };
  const saved = (text: string) => {
    // An earlier attempt to finish the visit may have failed.
    change.reset();
    finished(text);
  };
  const finish = (visit: StaffAppointment, status: AppointmentStatus) => {
    setMessage(null);
    change.mutate(
      { id: visit.id, status },
      {
        onSuccess: () => finished(t(`done.${status as VisitResult}`)),
        onSettled: () => setCancelling(null),
      },
    );
  };
  const results = (visit: StaffAppointment) =>
    RESULTS.filter((status) =>
      canTransitionAppointmentStatus(
        { status: visit.status, starts_at: new Date(visit.starts_at) },
        status,
        now,
      ),
    );
  const choose = (visit: StaffAppointment, status: VisitResult) => {
    if (status !== 'CANCELLED') return finish(visit, status);
    change.reset();
    setCancelling(visit);
  };
  const error =
    change.error instanceof ApiError && change.error.code === 'ILLEGAL_STATUS_TRANSITION'
      ? t('already_changed')
      : errorMessage(change.error);
  const status = { results, choose, error, pending: change.isPending };

  return {
    open: ({ id }) => show({ id }),
    create: (client, start) => show({ client, start }),
    actions: (visit) => [
      {
        key: 'open',
        label: t(visit.status === 'SCHEDULED' ? 'change' : 'open'),
        onSelect: () => show({ id: visit.id }),
      },
      ...results(visit).map((result) => ({
        key: result,
        label: t(`do.${result}`),
        danger: result === 'CANCELLED',
        onSelect: () => choose(visit, result),
      })),
    ],
    element: (
      <>
        {message || (error && !dialog) ? (
          <div className="sticky top-4 z-10 rounded-lg border border-border bg-white p-4 text-center shadow-xl">
            <Notice tone="success">{message}</Notice>
            <Notice tone="error">{dialog ? null : error}</Notice>
          </div>
        ) : null}
        {dialog?.id ? (
          <EditVisitDialog
            business={business}
            visit_id={dialog.id}
            status={status}
            now={now}
            onClose={() => show(null)}
            onSaved={() => saved(t('saved'))}
          />
        ) : null}
        {dialog && !dialog.id ? (
          <NewVisitDialog
            business={business}
            client={dialog.client}
            initial={dialog.start}
            now={now}
            onClose={() => show(null)}
            onSaved={() => saved(t('created'))}
          />
        ) : null}
        <ConfirmModal
          open={cancelling !== null}
          onClose={() => setCancelling(null)}
          onConfirm={() => cancelling && finish(cancelling, 'CANCELLED')}
          title={t('cancel_title')}
          description={
            cancelling ? (
              <span className="break-words">
                {t('cancel_text', {
                  client: text.client(cancelling.client),
                  date: text.range(cancelling),
                })}
              </span>
            ) : null
          }
          confirmLabel={t('do.CANCELLED')}
          cancelLabel={t('keep')}
          closeLabel={tBusiness('close')}
          destructive
          loading={change.isPending}
        />
      </>
    ),
  };
}
