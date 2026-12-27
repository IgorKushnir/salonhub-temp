import { zodResolver } from '@hookform/resolvers/zod';
import {
  type AdminInvite,
  type CreateAdminInviteInput,
  CreateAdminInviteSchema,
} from '@salonhub/shared';
import { Button, ConfirmModal, Input, Notice, Typography } from '@salonhub/shared/components';
import {
  useAdminInvitesQuery,
  useCreateAdminInviteMutation,
  useRevokeAdminInviteMutation,
} from '@salonhub/shared/queries/admin';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { InviteLink } from '@/components/InviteLink';
import { LoadFailed } from '@/components/LoadFailed';
import { getPathname } from '@/i18n/navigation';
import { useErrorMessage, useFieldError, useFocusFirstError } from '@/lib/form-errors';
import { useInstantText } from '@/lib/instant-text';

export function AdminInvites() {
  const t = useTranslations('admin_admins');
  const tBusiness = useTranslations('business');
  const locale = useLocale();
  const instant = useInstantText();
  const invites = useAdminInvitesQuery();
  const create = useCreateAdminInviteMutation();
  const revoke = useRevokeAdminInviteMutation();
  const errorMessage = useErrorMessage();
  const [revoking, setRevoking] = useState<AdminInvite | null>(null);
  const { register, handleSubmit, reset, formState } = useForm<CreateAdminInviteInput>({
    resolver: zodResolver(CreateAdminInviteSchema),
    defaultValues: { email: '' },
    shouldFocusError: false,
  });
  const formRef = useFocusFirstError(formState);
  const fieldError = useFieldError(formState.errors);
  // The link exists only in the answer to the request that created it. It goes away with its
  // invite, but not because the list could not be loaded.
  const pending = invites.data;
  const created =
    create.data && (!pending || pending.some(({ id }) => id === create.data.id))
      ? create.data
      : null;

  return (
    <>
      <section className="flex min-w-0 flex-col gap-4 border-t border-border pt-8">
        <Typography variant="title-m" as="h2">
          {t('invite')}
        </Typography>
        <form
          ref={formRef}
          noValidate
          onSubmit={handleSubmit((input) => create.mutate(input, { onSuccess: () => reset() }))}
          className="flex flex-col gap-4"
        >
          <Input
            {...register('email')}
            type="email"
            // Of another person, so the browser must not fill in the admin's own.
            autoComplete="off"
            label={t('email')}
            hint={t('email_hint')}
            error={fieldError('email')}
          />
          <Notice tone="error">{errorMessage(create.error)}</Notice>
          <Button type="submit" size="l" full disabled={create.isPending}>
            {t('create')}
          </Button>
        </form>
        {created ? (
          <InviteLink
            key={created.token}
            hint={t('link_hint', { date: instant(created.expires_at) })}
            href={
              window.location.origin +
              getPathname({
                locale,
                href: { pathname: '/admin/invite/[token]', params: { token: created.token } },
              })
            }
          />
        ) : null}
      </section>
      <section className="flex min-w-0 flex-col gap-4 border-t border-border pt-8">
        <Typography variant="title-m" as="h2">
          {t('pending')}
        </Typography>
        {!pending && invites.isError ? <LoadFailed onRetry={() => void invites.refetch()} /> : null}
        {pending?.length === 0 ? <p className="m-0">{t('no_pending')}</p> : null}
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {pending?.map((invite) => (
            <li key={invite.id} className="flex flex-wrap items-center justify-between gap-4">
              <span className="flex min-w-0 flex-col break-words">
                <span>{invite.email}</span>
                <span className="text-sm text-text-secondary">
                  {t('until', { date: instant(invite.expires_at) })}
                </span>
              </span>
              <Button variant="destructive-outline" onClick={() => setRevoking(invite)}>
                {t('revoke')}
              </Button>
            </li>
          ))}
        </ul>
        <Notice tone="error">{errorMessage(revoke.error)}</Notice>
      </section>
      <ConfirmModal
        open={revoking !== null}
        onClose={() => setRevoking(null)}
        onConfirm={() =>
          revoking && revoke.mutate(revoking.id, { onSettled: () => setRevoking(null) })
        }
        title={t('revoke_title')}
        description={
          revoking ? (
            <span className="break-words">{t('revoke_text', { email: revoking.email })}</span>
          ) : null
        }
        confirmLabel={t('revoke')}
        cancelLabel={t('keep')}
        closeLabel={tBusiness('close')}
        destructive
        loading={revoke.isPending}
      />
    </>
  );
}
