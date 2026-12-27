'use client';

import type { Admin } from '@salonhub/shared';
import { Badge, Button, ConfirmModal, Notice } from '@salonhub/shared/components';
import { useMeQuery } from '@salonhub/shared/queries';
import { useAdminsQuery, useRemoveAdminMutation } from '@salonhub/shared/queries/admin';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { useErrorMessage } from '@/lib/form-errors';
import { fullName } from '@/lib/person-name';
import { AdminInvites } from './AdminInvites';

/** Who is an admin, and invites for new ones. */
export function AdminList() {
  return (
    <>
      <Admins />
      <AdminInvites />
    </>
  );
}

function Admins() {
  const t = useTranslations('admin_admins');
  const tBusiness = useTranslations('business');
  const me = useMeQuery();
  const admins = useAdminsQuery();
  const remove = useRemoveAdminMutation();
  const errorMessage = useErrorMessage();
  const [removing, setRemoving] = useState<Admin | null>(null);

  if (!admins.data) {
    return admins.isError ? <LoadFailed onRetry={() => void admins.refetch()} /> : null;
  }
  return (
    <div className="flex flex-col gap-4">
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {admins.data.map((admin) => (
          <li
            key={admin.id}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border p-6"
          >
            <span className="flex min-w-0 flex-col break-words">
              <strong>{fullName(admin)}</strong>
              <span className="text-sm text-text-secondary">{admin.email}</span>
            </span>
            {admin.id === me.data?.id ? (
              <Badge tone="primary">{t('you')}</Badge>
            ) : (
              <Button variant="destructive-outline" onClick={() => setRemoving(admin)}>
                {t('remove')}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <Notice tone="error">{errorMessage(remove.error)}</Notice>
      <ConfirmModal
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() =>
          removing && remove.mutate(removing.id, { onSettled: () => setRemoving(null) })
        }
        title={t('remove_title')}
        description={
          removing ? (
            <span className="break-words">{t('remove_text', { name: fullName(removing) })}</span>
          ) : null
        }
        confirmLabel={t('remove')}
        cancelLabel={tBusiness('cancel')}
        closeLabel={tBusiness('close')}
        destructive
        loading={remove.isPending}
      />
    </div>
  );
}
