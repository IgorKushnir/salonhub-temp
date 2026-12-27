'use client';

import { Typography } from '@salonhub/shared/components';
import {
  useAcceptAdminInviteMutation,
  useAdminInvitePreviewQuery,
} from '@salonhub/shared/queries/admin';
import { useTranslations } from 'next-intl';
import { InviteConfirm } from '@/components/InviteConfirm';
import { useRouter } from '@/i18n/navigation';
import { useInstantText } from '@/lib/instant-text';

/** What an invited admin accepts, and a button to do it. */
export function AdminInviteJoin({ token }: { token: string }) {
  const t = useTranslations('admin_invite');
  const router = useRouter();
  const instant = useInstantText();
  const preview = useAdminInvitePreviewQuery(token);
  const accept = useAcceptAdminInviteMutation();

  return (
    <InviteConfirm
      preview={preview}
      accept={accept}
      notValid={t('not_valid')}
      confirmLabel={t('accept')}
      onConfirm={() => accept.mutate(token, { onSuccess: () => router.replace('/admin') })}
    >
      {({ expires_at }) => (
        <>
          <Typography>{t('text')}</Typography>
          <Typography color="secondary">{t('until', { date: instant(expires_at) })}</Typography>
        </>
      )}
    </InviteConfirm>
  );
}
