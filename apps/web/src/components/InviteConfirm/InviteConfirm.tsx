'use client';

import { ApiError } from '@salonhub/shared/api';
import { Button, Notice, Typography } from '@salonhub/shared/components';
import { useMeQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { useRouter } from '@/i18n/navigation';
import { useErrorMessage } from '@/lib/form-errors';
import { isMissing } from '@/lib/is-missing';
import { fullName } from '@/lib/person-name';
import { useSignedIn } from '@/lib/session';

const isInvalid = (error: unknown) =>
  isMissing(error) || (error instanceof ApiError && error.code === 'INVITE_NOT_VALID');

export interface InviteConfirmProps<T> {
  preview: { data: T | undefined; error: unknown; isError: boolean; refetch: () => unknown };
  accept: { error: unknown; isPending: boolean; isSuccess: boolean };
  /** What the person accepts. */
  children: (preview: T) => ReactNode;
  notValid: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/** The page behind an invite link: sign-in and back for a visitor, a confirmation for a user. */
export function InviteConfirm<T>({
  preview,
  accept,
  children,
  notValid,
  confirmLabel,
  onConfirm,
}: InviteConfirmProps<T>) {
  const t = useTranslations('invite');
  const signedIn = useSignedIn();
  const router = useRouter();
  const errorMessage = useErrorMessage();

  if (isInvalid(preview.error) || isInvalid(accept.error)) {
    return <Notice tone="error">{notValid}</Notice>;
  }
  if (!preview.data) {
    if (!preview.isError) return null;
    return (
      <LoadFailed
        text={
          preview.error instanceof ApiError && preview.error.status === 429
            ? errorMessage(preview.error)
            : undefined
        }
        onRetry={() => void preview.refetch()}
      />
    );
  }
  const open = (pathname: '/registration' | '/login') =>
    router.push({ pathname, query: { redirect: window.location.pathname } });
  return (
    <div className="flex min-w-0 flex-col gap-6 text-center break-words">
      {children(preview.data)}
      {signedIn ? (
        <SignedIn
          confirming={accept.isPending || accept.isSuccess}
          confirmLabel={confirmLabel}
          onConfirm={onConfirm}
        />
      ) : null}
      {signedIn === false ? (
        <>
          <Typography color="secondary">{t('sign_in')}</Typography>
          {/* First, because most invited people are new here. */}
          <Button size="l" full onClick={() => open('/registration')}>
            {t('register')}
          </Button>
          <Button size="l" full variant="primary-outline" onClick={() => open('/login')}>
            {t('log_in')}
          </Button>
        </>
      ) : null}
      <Notice tone="error">{errorMessage(accept.error)}</Notice>
    </div>
  );
}

/** Names the account first: a wrong one is easy to miss. */
function SignedIn({
  confirming,
  confirmLabel,
  onConfirm,
}: {
  confirming: boolean;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  const t = useTranslations('invite');
  const me = useMeQuery();
  if (!me.data) return me.isError ? <LoadFailed onRetry={() => void me.refetch()} /> : null;
  return (
    <>
      <Typography>
        {t('account', { name: fullName(me.data), contact: me.data.email ?? me.data.phone ?? '' })}
      </Typography>
      <Button size="l" full disabled={confirming} onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </>
  );
}
