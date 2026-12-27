'use client';

import { Notice } from '@salonhub/shared/components';
import { useMeQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LoadFailed } from '@/components/LoadFailed';
import { RequireSignIn } from '@/components/RequireSignIn';

/**
 * Shows the content to an admin; for everybody else the page does not exist. This only keeps the
 * panel out of the way: the API checks the right with every request.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  return (
    <RequireSignIn>
      <AdminOnly>{children}</AdminOnly>
    </RequireSignIn>
  );
}

function AdminOnly({ children }: { children: ReactNode }) {
  const t = useTranslations('admin');
  const me = useMeQuery();
  if (me.data?.is_admin) return children;
  if (!me.data && !me.isError) return null;
  return (
    <main className="px-4 py-8 text-center">
      {me.data ? (
        <Notice tone="error">{t('not_found')}</Notice>
      ) : (
        <LoadFailed onRetry={() => void me.refetch()} />
      )}
    </main>
  );
}
