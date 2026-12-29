'use client';

import { EmptyState } from '@salonhub/shared/components';
import { useMyFavoritesQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { BusinessCards } from '@/components/BusinessCards';
import { LoadFailed } from '@/components/LoadFailed';
import { RequireSignIn } from '@/components/RequireSignIn';
import { MoreButton } from '@/components/Visits/MoreButton';
import { Link } from '@/i18n/navigation';

/** The businesses the signed-in user has saved. */
export function MyFavorites() {
  return (
    <RequireSignIn>
      <Favorites />
    </RequireSignIn>
  );
}

function Favorites() {
  const t = useTranslations('my_favorites');
  const list = useMyFavoritesQuery();
  // A business saved meanwhile moves the others to the next page, so one can come twice.
  const items = list.data && [
    ...new Map(
      list.data.pages.flatMap((page) => page.items).map((business) => [business.id, business]),
    ).values(),
  ];

  if (!items) return list.isError ? <LoadFailed onRetry={() => void list.refetch()} /> : null;
  if (!items.length) {
    return <EmptyState actions={<Link href="/salons">{t('find')}</Link>}>{t('empty')}</EmptyState>;
  }
  return (
    <div className="flex flex-col gap-4">
      <BusinessCards businesses={items} as="h2" />
      <MoreButton list={list} />
    </div>
  );
}
