'use client';

import type { OwnedBusinessDetails, StaffAppointment } from '@salonhub/shared';
import { Button, ConfirmModal, Modal, Notice } from '@salonhub/shared/components';
import {
  useAppointmentQuery,
  useEmployeesQuery,
  useMeQuery,
  useProceduresQuery,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { type ReactNode, useRef, useState } from 'react';
import { QueryLoader } from '@/components/QueryLoader';
import { useVisitText } from '@/lib/visit-text';
import type { KnownClient } from './ClientField';
import type { VisitResult } from './useVisits';
import { VisitDetails } from './VisitDetails';
import { VisitForm, type VisitStart } from './VisitForm';
import { VisitStatus } from './VisitStatus';

interface DialogProps {
  business: OwnedBusinessDetails;
  now: Date;
  onClose: () => void;
  onSaved: () => void;
}

export interface NewVisitDialogProps extends DialogProps {
  client?: KnownClient;
  initial?: VisitStart;
}

export function NewVisitDialog({
  business,
  client,
  initial,
  now,
  onClose,
  onSaved,
}: NewVisitDialogProps) {
  const t = useTranslations('visit');
  return (
    <Shell title={t('new_title')} onClose={onClose}>
      {(onDirtyChange) => (
        <Loaded business={business}>
          {(records) => (
            <VisitForm
              {...records}
              business={business}
              client={client}
              initial={initial}
              now={now}
              onDirtyChange={onDirtyChange}
              onSaved={onSaved}
            />
          )}
        </Loaded>
      )}
    </Shell>
  );
}

export interface EditVisitDialogProps extends DialogProps {
  visit_id: string;
  /** Finishing the visit. It is shared with the menus of the lists. */
  status: {
    results: (visit: StaffAppointment) => VisitResult[];
    choose: (visit: StaffAppointment, result: VisitResult) => void;
    error?: string;
    pending: boolean;
  };
}

export function EditVisitDialog({
  business,
  visit_id,
  status,
  now,
  onClose,
  onSaved,
}: EditVisitDialogProps) {
  const t = useTranslations('visit');
  const tVisits = useTranslations('appointments');
  const text = useVisitText(business);
  const query = useAppointmentQuery(business.id, visit_id);
  const [dirty, setDirty] = useState(false);
  // A form keeps the values it started with, so what an earlier dialog has left is not enough.
  const visit = { ...query, data: query.isFetchedAfterMount ? query.data : undefined };
  const editable = visit.data?.status === 'SCHEDULED';
  // Somebody else has finished the visit while it was open: the form is gone, with its error.
  const [wasEditable, setWasEditable] = useState(false);
  if (editable && !wasEditable) setWasEditable(true);
  const overtaken = wasEditable && !editable && !status.pending;

  return (
    <Shell
      title={t('title')}
      status={visit.data ? <VisitStatus status={visit.data.status} /> : null}
      readOnly={!editable}
      onClose={onClose}
    >
      {(onDirtyChange) => (
        <QueryLoader queries={[visit]} notFound={t('not_found')}>
          {(saved) => (
            <div className="flex flex-col gap-6">
              <Notice tone="error">
                {status.error ?? (overtaken ? tVisits('already_changed') : undefined)}
              </Notice>
              {editable ? (
                <>
                  <Loaded business={business}>
                    {(records) => (
                      <VisitForm
                        {...records}
                        business={business}
                        visit={saved}
                        now={now}
                        onDirtyChange={(next) => {
                          onDirtyChange(next);
                          setDirty(next);
                        }}
                        onSaved={onSaved}
                      />
                    )}
                  </Loaded>
                  <div className="flex flex-col gap-2 border-t border-border pt-6">
                    <StatusButtons visit={saved} status={status} disabled={dirty} />
                    {dirty ? (
                      <p className="m-0 text-center text-xs text-text-secondary">
                        {t('save_first')}
                      </p>
                    ) : null}
                  </div>
                </>
              ) : (
                <VisitDetails business={business} visit={saved} />
              )}
              <p className="m-0 text-center text-sm break-words text-text-secondary">
                {saved.creator
                  ? t('created_by', {
                      name: text.creator(saved.creator),
                      date: text.date(saved.created_at),
                    })
                  : t('booked_by_guest', { date: text.date(saved.created_at) })}
              </p>
            </div>
          )}
        </QueryLoader>
      )}
    </Shell>
  );
}

function StatusButtons({
  visit,
  status,
  disabled,
}: Pick<EditVisitDialogProps, 'status'> & { visit: StaffAppointment; disabled: boolean }) {
  const t = useTranslations('appointments');
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      {status.results(visit).map((result) => (
        <Button
          key={result}
          full
          variant={result === 'CANCELLED' ? 'destructive-outline' : 'primary-outline'}
          disabled={disabled || status.pending}
          onClick={() => status.choose(visit, result)}
        >
          {t(`do.${result}`)}
        </Button>
      ))}
    </div>
  );
}

/** What the form chooses from. */
function Loaded({
  business,
  children,
}: {
  business: OwnedBusinessDetails;
  children: (
    records: Pick<Parameters<typeof VisitForm>[0], 'procedures' | 'employees' | 'user_id'>,
  ) => ReactNode;
}) {
  const t = useTranslations('business');
  const procedures = useProceduresQuery(business.id);
  const employees = useEmployeesQuery(business.id);
  const me = useMeQuery();
  return (
    <QueryLoader queries={[procedures, employees, me]} notFound={t('not_found')}>
      {(all, staff, { id }) => children({ procedures: all, employees: staff, user_id: id })}
    </QueryLoader>
  );
}

/** Dialog that asks before it loses what the user has changed. */
function Shell({
  title,
  status,
  readOnly = false,
  onClose,
  children,
}: {
  title: string;
  status?: ReactNode;
  /** Nothing can be lost, even if a form had changes before. */
  readOnly?: boolean;
  onClose: () => void;
  children: (onDirtyChange: (dirty: boolean) => void) => ReactNode;
}) {
  const t = useTranslations('visit');
  const tBusiness = useTranslations('business');
  const dirty = useRef(false);
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Modal
        open
        title={title}
        status={status}
        closeLabel={tBusiness('close')}
        onClose={() => (dirty.current && !readOnly ? setAsking(true) : onClose())}
      >
        {children((next) => {
          dirty.current = next;
        })}
      </Modal>
      <ConfirmModal
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={onClose}
        title={t('discard_title')}
        description={t('discard_text')}
        confirmLabel={t('discard')}
        cancelLabel={t('stay')}
        closeLabel={tBusiness('close')}
        destructive
      />
    </>
  );
}
