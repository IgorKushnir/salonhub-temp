'use client';

import { buttonClasses, DropdownMenu } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { AddBusinessLink } from '@/components/AddBusinessLink';
import { useSignedIn } from '@/lib/session';
import { AppLink } from './AppLink';
import { useAccountBusinesses } from './useAccountBusinesses';

/**
 * Header of a wide screen: the way to the own business, a choice of several, or "Add a business"
 * for those who have none.
 */
export function BusinessShortcut() {
  return useSignedIn() ? <OwnShortcut /> : <AddButton />;
}

function AddButton() {
  const t = useTranslations('site');
  return (
    <AddBusinessLink className={`${buttonClasses()} hover:text-white`}>
      {t('add_business')}
    </AddBusinessLink>
  );
}

function OwnShortcut() {
  const t = useTranslations('account');
  const businesses = useAccountBusinesses();
  // Nothing rather than a button that changes under the pointer.
  if (!businesses) return null;
  const [first, second] = businesses.items;
  if (!first) return <AddButton />;
  if (!second && !businesses.hasMore) {
    return (
      <AppLink
        href={first.href}
        className={`${buttonClasses({ variant: 'ghost' })} !border-border`}
      >
        <span className="max-w-48 truncate">{first.label}</span>
      </AppLink>
    );
  }
  return (
    <DropdownMenu
      trigger={t('businesses')}
      items={[
        ...businesses.items,
        ...(businesses.hasMore
          ? [{ key: 'all', label: t('all_businesses'), href: '/businesses' }]
          : []),
      ]}
      linkComponent={AppLink}
    />
  );
}
