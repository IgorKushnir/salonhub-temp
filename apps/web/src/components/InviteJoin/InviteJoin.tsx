'use client';

import { Typography } from '@salonhub/shared/components';
import { useAcceptInviteMutation, useInvitePreviewQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { InviteConfirm } from '@/components/InviteConfirm';
import { useRouter } from '@/i18n/navigation';

/** What is behind an invite link, and a button to join. */
export function InviteJoin({ token }: { token: string }) {
  const t = useTranslations('invite');
  const tRole = useTranslations('role');
  const router = useRouter();
  const preview = useInvitePreviewQuery(token);
  const accept = useAcceptInviteMutation();

  return (
    <InviteConfirm
      preview={preview}
      accept={accept}
      notValid={t('not_valid')}
      confirmLabel={t('join')}
      onConfirm={() =>
        accept.mutate(token, {
          onSuccess: ({ business_id }) =>
            router.replace({ pathname: '/businesses/[business_id]', params: { business_id } }),
        })
      }
    >
      {({ business_name, role }) => (
        <Typography>{t('text', { business: business_name, role: tRole(role) })}</Typography>
      )}
    </InviteConfirm>
  );
}
