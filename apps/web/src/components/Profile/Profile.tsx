'use client';

import { Button, ConfirmModal, Notice } from '@salonhub/shared/components';
import { useDeleteMeMutation, useLogoutMutation, useMeQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { clearTokens } from '@/lib/api';
import { useErrorMessage } from '@/lib/form-errors';
import { useSignedIn } from '@/lib/session';
import { ProfileForm } from './ProfileForm';

/** Sends visitors to login; the server cannot do it, because it never sees the tokens. */
export function Profile() {
  const signedIn = useSignedIn();
  const router = useRouter();
  /** Set when the user leaves on purpose: then the home page opens and not login. */
  const leaving = useRef(false);

  useEffect(() => {
    if (signedIn !== false) return;
    if (leaving.current) router.replace('/');
    else {
      const redirect = window.location.pathname + window.location.search;
      router.replace({ pathname: '/login', query: { redirect } });
    }
  }, [signedIn, router]);

  if (!signedIn) return null;
  return (
    <Account
      onLeave={() => {
        leaving.current = true;
        clearTokens();
      }}
    />
  );
}

function Account({ onLeave }: { onLeave: () => void }) {
  const t = useTranslations('profile');
  const me = useMeQuery();
  const logout = useLogoutMutation();
  const remove = useDeleteMeMutation();
  const errorMessage = useErrorMessage();
  const [confirming, setConfirming] = useState(false);

  return (
    <>
      {me.data ? (
        <ProfileForm user={me.data} />
      ) : me.isError ? (
        <div className="flex flex-col items-center gap-4">
          <Notice tone="error">{t('load_failed')}</Notice>
          <Button variant="primary-outline" onClick={() => void me.refetch()}>
            {t('retry')}
          </Button>
        </div>
      ) : null}
      <div className="flex flex-col gap-4 border-t border-border pt-8">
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
        <Notice tone="error">{errorMessage(remove.error)}</Notice>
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
