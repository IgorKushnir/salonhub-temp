'use client';

import { buttonClasses, DropdownMenu, Icon } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useSignedIn } from '@/lib/session';
import { AppLink } from './AppLink';
import { useAccountItems } from './useAccountItems';
import { useSignOut } from './useSignOut';

/** Header of a wide screen: the profile menu for a signed-in user, login for a visitor. */
export function AccountMenu() {
  const t = useTranslations('account');
  const signedIn = useSignedIn();
  if (signedIn === null) return null;
  return signedIn ? (
    <ProfileMenu />
  ) : (
    <Link href="/login" className={buttonClasses({ variant: 'ghost' }) + ' !border-border'}>
      {t('login')}
      <Icon name="login" />
    </Link>
  );
}

function ProfileMenu() {
  const t = useTranslations('account');
  const signOut = useSignOut();
  const pages = useAccountItems();
  return (
    <DropdownMenu
      trigger={<Icon name="user" />}
      triggerLabel={t('label')}
      chevron={false}
      items={[
        ...pages.map(({ icon, ...item }) => ({ ...item, icon: <Icon name={icon} /> })),
        {
          key: 'logout',
          danger: true,
          label: t('logout'),
          icon: <Icon name="logout" />,
          onSelect: () => signOut(),
        },
      ]}
      linkComponent={AppLink}
    />
  );
}
