'use client';

import { Icon } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { AccountDrawer, AccountMenu, BusinessShortcut } from '@/components/AccountMenu';
import { LocaleSwitcher } from '@/components/LocaleSwitcher';
import { Link, usePathname } from '@/i18n/navigation';

/** Top of every page. It stays in view while the page scrolls. */
export function SiteHeader() {
  const t = useTranslations('site');
  const account = useTranslations('account');
  const pathname = usePathname();
  // The page the menu was opened on: another page closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  const close = useCallback(() => setOpenedOn(null), []);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white">
      <div className="relative mx-auto flex h-14 max-w-400 items-center justify-between px-4 lg:h-18 lg:px-12 min-[1441px]:px-24">
        <div className="hidden lg:block">
          <LocaleSwitcher />
        </div>
        <Link
          href="/"
          onClick={close}
          className="absolute left-1/2 -translate-x-1/2 text-title-xl font-bold tracking-wide text-text-primary uppercase"
        >
          {t('name')}
        </Link>
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          <BusinessShortcut />
          <AccountMenu />
        </div>
        <button
          type="button"
          aria-label={account('menu')}
          aria-expanded={open}
          onClick={() => setOpenedOn(open ? null : pathname)}
          className={`ml-auto flex size-10 cursor-pointer items-center justify-center rounded-lg border border-border text-text-primary focus-visible:outline-2 focus-visible:outline-primary lg:hidden ${
            open ? 'bg-surface-page' : 'bg-white'
          }`}
        >
          <Icon name="user" />
        </button>
      </div>
      {open ? <AccountDrawer onClose={close} /> : null}
    </header>
  );
}
