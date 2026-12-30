'use client';

import { Button, ConfirmModal, Notice } from '@salonhub/shared/components';
import { useDeleteMeMutation, useLogoutMutation, useMeQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { ImagesPanel } from '@/components/ImagesPanel';
import { RequireSignIn } from '@/components/RequireSignIn';
import { clearTokens } from '@/lib/api';
import { ProfileForm } from './ProfileForm';

export function Profile() {
  const leaving = useRef(false);
  return (
    <RequireSignIn leaving={leaving}>
      <Account
        onLeave={() => {
          leaving.current = true;
          clearTokens();
        }}
      />
    </RequireSignIn>
  );
}

function Account({ onLeave }: { onLeave: () => void }) {
  const t = useTranslations('profile');
  const me = useMeQuery();
  const logout = useLogoutMutation();
  const remove = useDeleteMeMutation();
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      {me.data ? (
        <>
          <ProfileForm user={me.data} />
          <ImagesPanel owner={{ owner_type: 'USER' }} kind="AVATAR" name={me.data.first_name} />
        </>
      ) : me.isError ? (
        <div className="flex flex-col items-center gap-4">
          <Notice tone="error">{t('load_failed')}</Notice>
          <Button variant="primary-outline" onClick={() => void me.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : null}
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-white p-4 sm:p-6">
        <Button
          size="l"
          full
          variant="primary-outline"
          disabled={logout.isPending}
          // Also when the server cannot be reached: this browser forgets the session anyway.
          onClick={() => logout.mutate(undefined, { onSettled: onLeave })}
        >
          {t('logout')}
        </Button>
        <Button size="l" full variant="destructive-outline" onClick={() => setConfirming(true)}>
          {t('delete')}
        </Button>
      </div>
      <ConfirmModal
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          remove.mutate(undefined, {
            onSuccess: onLeave,
            onError: () => setConfirming(false),
          })
        }
        title={t('delete_title')}
        description={t('delete_text')}
        confirmLabel={t('delete_confirm')}
        cancelLabel={t('cancel')}
        closeLabel={t('close')}
        destructive
        loading={remove.isPending}
      />
    </>
  );
}
