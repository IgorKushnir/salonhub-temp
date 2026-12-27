'use client';

import {
  type AppointmentStatus,
  canTransitionAppointmentStatus,
  type OwnedBusinessDetails,
  type StaffAppointment,
} from '@salonhub/shared';
import { ApiError } from '@salonhub/shared/api';
import { ConfirmModal, type DropdownMenuItem } from '@salonhub/shared/components';
import { useUpdateAppointmentStatusMutation } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { type ReactNode, useState } from 'react';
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
  const now = useNow();
  const [dialog, setDialog] = useState<{
    id?: string;
    client?: KnownClient;
    start?: VisitStart;
  } | null>(null);
  const [cancelling, setCancelling] = useState<StaffAppointment | null>(null);
  const change = useUpdateAppointmentStatusMutation(business.id, {
    errorMessage: (error) =>
      error instanceof ApiError && error.code === 'ILLEGAL_STATUS_TRANSITION'
        ? t('already_changed')
        : undefined,
  });

  const close = () => setDialog(null);
  const finish = (visit: StaffAppointment, status: AppointmentStatus) => {
    change.mutate(
      { id: visit.id, status },
      {
        onSuccess: close,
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
    setCancelling(visit);
  };
  const status = { results, choose, pending: change.isPending };

  return {
    open: ({ id }) => setDialog({ id }),
    create: (client, start) => setDialog({ client, start }),
    actions: (visit) => [
      {
        key: 'open',
        label: t(visit.status === 'SCHEDULED' ? 'change' : 'open'),
        onSelect: () => setDialog({ id: visit.id }),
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
        {dialog?.id ? (
          <EditVisitDialog
            business={business}
            visit_id={dialog.id}
            status={status}
            now={now}
            onClose={close}
            onSaved={close}
          />
        ) : null}
        {dialog && !dialog.id ? (
          <NewVisitDialog
            business={business}
            client={dialog.client}
            initial={dialog.start}
            now={now}
            onClose={close}
            onSaved={close}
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
