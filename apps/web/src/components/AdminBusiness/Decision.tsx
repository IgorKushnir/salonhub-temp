import { zodResolver } from '@hookform/resolvers/zod';
import {
  type AdminBusinessDetails,
  type RejectBusinessFormInput,
  RejectBusinessFormSchema,
} from '@salonhub/shared';
import { Button, ConfirmModal, Modal, Notice, Textarea } from '@salonhub/shared/components';
import { useDecideBusinessMutation } from '@salonhub/shared/queries/admin';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useErrorMessage, useFieldError, useFocusFirstError } from '@/lib/form-errors';
import { Section } from './Section';

export interface DecisionProps {
  business: AdminBusinessDetails;
  /** A newer version is on its way, so nothing can be decided about this one. */
  loading: boolean;
}

/** Approves or rejects the version on the screen. Only while the business waits. */
export function Decision({ business, loading }: DecisionProps) {
  const t = useTranslations('admin_business');
  const tBusiness = useTranslations('business');
  const [dialog, setDialog] = useState<'approve' | 'reject' | null>(null);
  const decide = useDecideBusinessMutation(business.id);
  const errorMessage = useErrorMessage();
  // Lives outside of the dialog, so a typed reason stays when the decision is refused.
  const form = useForm<RejectBusinessFormInput>({
    resolver: zodResolver(RejectBusinessFormSchema),
    defaultValues: { reason: '' },
    shouldFocusError: false,
  });
  const formRef = useFocusFirstError(form.formState);
  const fieldError = useFieldError(form.formState.errors);

  const { updated_at, missing_for_review: missing } = business;
  const waiting = business.status === 'PENDING_REVIEW';
  const close = () => setDialog(null);
  const open = (next: 'approve' | 'reject') => {
    decide.reset();
    setDialog(next);
  };

  if (!waiting && decide.isIdle) return null;
  return (
    <Section title={t('decision')}>
      {decide.isSuccess ? (
        <Notice tone="success">
          {t(decide.variables.action === 'APPROVE' ? 'approved' : 'rejected')}
        </Notice>
      ) : null}
      <Notice tone="error">{errorMessage(decide.error)}</Notice>
      {waiting ? (
        <>
          {missing.length ? (
            <div>
              <p className="m-0">{t('missing')}</p>
              <ul className="m-0 pl-6">
                {missing.map((part) => (
                  <li key={part}>{tBusiness(`missing.${part}`)}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-4">
            <Button
              size="l"
              disabled={loading || missing.length > 0}
              onClick={() => open('approve')}
            >
              {t('approve')}
            </Button>
            <Button
              size="l"
              variant="destructive-outline"
              disabled={loading}
              onClick={() => open('reject')}
            >
              {t('reject')}
            </Button>
          </div>
        </>
      ) : null}
      <ConfirmModal
        open={dialog === 'approve'}
        onClose={close}
        onConfirm={() => decide.mutate({ action: 'APPROVE', updated_at }, { onSettled: close })}
        title={t('approve_title')}
        description={
          <span className="break-words">{t('approve_text', { name: business.name })}</span>
        }
        confirmLabel={t('approve')}
        cancelLabel={tBusiness('cancel')}
        closeLabel={tBusiness('close')}
        loading={decide.isPending}
      />
      <Modal
        open={dialog === 'reject'}
        onClose={close}
        title={t('reject_title')}
        closeLabel={tBusiness('close')}
      >
        <form
          ref={formRef}
          noValidate
          onSubmit={form.handleSubmit(({ reason }) =>
            decide.mutate({ action: 'REJECT', reason, updated_at }, { onSettled: close }),
          )}
          className="flex flex-col gap-6"
        >
          <Textarea
            {...form.register('reason')}
            value={form.watch('reason')}
            data-autofocus
            label={t('reject_reason')}
            hint={t('reject_hint')}
            maxLength={2000}
            rows={6}
            error={fieldError('reason')}
          />
          <Button
            type="submit"
            size="l"
            full
            variant="destructive-bold"
            disabled={decide.isPending}
          >
            {t('reject')}
          </Button>
        </form>
      </Modal>
    </Section>
  );
}
