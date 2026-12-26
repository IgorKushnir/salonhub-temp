'use client';

import { ApiError } from '@salonhub/shared/api';
import { Button, Notice, Typography } from '@salonhub/shared/components';
import {
  useAcceptInviteMutation,
  useInvitePreviewQuery,
  useMeQuery,
} from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { LoadFailed } from '@/components/LoadFailed';
import { useRouter } from '@/i18n/navigation';
import { useErrorMessage } from '@/lib/form-errors';
import { isMissing } from '@/lib/is-missing';
import { useSignedIn } from '@/lib/session';

const isInvalid = (error: unknown) =>
  isMissing(error) || (error instanceof ApiError && error.code === 'INVITE_NOT_VALID');

/** What is behind an invite link, and a button to join. */
export function InviteJoin({ token }: { token: string }) {
  const t = useTranslations('invite');
  const tRole = useTranslations('role');
  const signedIn = useSignedIn();
  const router = useRouter();
  const preview = useInvitePreviewQuery(token);
  const accept = useAcceptInviteMutation();
  const errorMessage = useErrorMessage();

  if (isInvalid(preview.error) || isInvalid(accept.error)) {
    return <Notice tone="error">{t('not_valid')}</Notice>;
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
  const { business_name, role } = preview.data;
  const open = (pathname: '/registration' | '/login') =>
    router.push({ pathname, query: { redirect: window.location.pathname } });
  return (
    <div className="flex min-w-0 flex-col gap-6 text-center break-words">
      <Typography>{t('text', { business: business_name, role: tRole(role) })}</Typography>
      {signedIn ? (
        <SignedIn
          joining={accept.isPending || accept.isSuccess}
          onJoin={() =>
            accept.mutate(token, {
              onSuccess: ({ business_id }) =>
                router.replace({ pathname: '/businesses/[business_id]', params: { business_id } }),
            })
          }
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

/** Names the account first: the link works for whoever has it. */
function SignedIn({ joining, onJoin }: { joining: boolean; onJoin: () => void }) {
  const t = useTranslations('invite');
  const me = useMeQuery();
  if (!me.data) return me.isError ? <LoadFailed onRetry={() => void me.refetch()} /> : null;
  const { first_name, last_name, email, phone } = me.data;
  return (
    <>
      <Typography>
        {t('account', {
          name: [first_name, last_name].filter(Boolean).join(' '),
          contact: email ?? phone ?? '',
        })}
      </Typography>
      <Button size="l" full disabled={joining} onClick={onJoin}>
        {t('join')}
      </Button>
    </>
  );
}
