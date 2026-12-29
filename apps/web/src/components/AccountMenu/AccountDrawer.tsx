'use client';

import { routing } from '@salonhub/internationalization';
import { Icon, MenuPanel, type MenuPanelItem } from '@salonhub/shared/components';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useAddBusinessHref } from '@/components/AddBusinessLink';
import { LocaleLink } from '@/components/LocaleSwitcher';
import { useSignedIn } from '@/lib/session';
import { AppLink } from './AppLink';
import { useAccountBusinesses } from './useAccountBusinesses';
import { useAccountItems } from './useAccountItems';
import { useSignOut } from './useSignOut';

export interface AccountDrawerProps {
  onClose: () => void;
}

/** The menu of a small screen, below the header. The languages have a screen of their own. */
export function AccountDrawer({ onClose }: AccountDrawerProps) {
  const [languages, setLanguages] = useState(false);
  const signedIn = useSignedIn();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    // The menu does not exist on a wide screen: it must not stay open and hold the scroll.
    const wide = window.matchMedia?.('(min-width: 64rem)');
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    wide?.addEventListener('change', onClose);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKeyDown);
      wide?.removeEventListener('change', onClose);
    };
  }, [onClose]);

  if (languages) return <Languages onBack={() => setLanguages(false)} onSelect={onClose} />;
  const props = { onClose, onLanguages: () => setLanguages(true) };
  return (
    <div className="absolute inset-x-0 top-full h-[calc(100dvh-100%)] overflow-y-auto bg-white transition-transform duration-200 lg:hidden starting:translate-x-full">
      {signedIn ? <SignedInPanel {...props} /> : <Panel {...props} signedIn={signedIn} />}
    </div>
  );
}

interface PanelProps {
  onClose: () => void;
  onLanguages: () => void;
}

function SignedInPanel(props: PanelProps) {
  const signOut = useSignOut();
  return (
    <Panel
      {...props}
      signedIn
      businesses={useAccountBusinesses()?.items}
      account={useAccountItems()}
      onLogout={() => signOut(props.onClose)}
    />
  );
}

function Panel({
  onClose,
  onLanguages,
  signedIn,
  businesses,
  account = [],
  onLogout,
}: PanelProps & {
  signedIn: boolean | null;
  /** `undefined` while those of a signed-in user load. */
  businesses?: MenuPanelItem[];
  account?: MenuPanelItem[];
  onLogout?: () => void;
}) {
  const t = useTranslations('account');
  const site = useTranslations('site');
  const language = useTranslations('language');
  const addBusinessHref = useAddBusinessHref();
  const link = (item: MenuPanelItem) => ({ ...item, onSelect: onClose });
  const add: MenuPanelItem = {
    key: 'add',
    label: site('add_business'),
    icon: 'briefcase',
    href: addBusinessHref,
  };
  // The own businesses take the place of "Add a business".
  let businessRows: MenuPanelItem[] = [add];
  if (signedIn && !businesses) businessRows = [];
  if (businesses?.length) {
    businessRows = businesses.map((business) => ({ ...business, icon: 'briefcase' }));
  }
  return (
    <MenuPanel
      title={t('for_client')}
      linkComponent={AppLink}
      groups={[
        businessRows.map(link),
        account.map(link),
        [{ key: 'language', label: language('label'), icon: 'globe', onSelect: onLanguages }],
        signedIn === false
          ? [link({ key: 'login', label: t('login'), icon: 'login', href: '/login' })]
          : [],
        onLogout ? [{ key: 'logout', label: t('logout'), icon: 'logout', onSelect: onLogout }] : [],
      ]}
    />
  );
}

function Languages({ onBack, onSelect }: { onBack: () => void; onSelect: () => void }) {
  const t = useTranslations('account');
  const language = useTranslations('language');
  const current = useLocale();
  return (
    <div className="fixed inset-0 z-10 overflow-y-auto bg-white lg:hidden">
      <div className="relative flex h-15 items-center justify-center border-b border-border">
        <button
          type="button"
          aria-label={t('back')}
          onClick={onBack}
          className="absolute left-2 flex size-10 cursor-pointer items-center justify-center rounded-lg text-text-primary"
        >
          <Icon name="arrow-left" />
        </button>
        <p className="m-0 text-title-m font-semibold text-text-primary">{language('label')}</p>
      </div>
      <MenuPanel
        linkComponent={LocaleLink}
        groups={[
          routing.locales.map((locale) => ({
            key: locale,
            label: language(locale),
            href: locale,
            checked: locale === current,
            onSelect,
          })),
        ]}
      />
    </div>
  );
}
