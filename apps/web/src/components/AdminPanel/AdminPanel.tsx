'use client';

import { SideMenu, type SidebarLinkProps } from '@salonhub/shared/components';
import { useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode } from 'react';
import { RequireAdmin } from '@/components/RequireAdmin';
import { Link, usePathname } from '@/i18n/navigation';

const PAGES = [
  { key: 'businesses', href: '/admin' },
  { key: 'suggestions', href: '/admin/suggestions' },
  { key: 'admins', href: '/admin/admins' },
] as const;

const isActive = (href: string, pathname: string) =>
  href === '/admin'
    ? pathname === href || pathname.startsWith('/admin/businesses')
    : pathname === href;

/** The sidebar knows only texts as addresses; all of them come from `PAGES`. */
const PanelLink = ({ href, ...props }: SidebarLinkProps) => (
  <Link
    href={href as (typeof PAGES)[number]['href']}
    {...(props as Omit<ComponentProps<'a'>, 'href'>)}
  />
);

/** Everything around a page of the admin panel. */
export function AdminPanel({ children }: { children: ReactNode }) {
  const t = useTranslations('admin');
  const tBusiness = useTranslations('business');
  const pathname = usePathname();

  return (
    <RequireAdmin>
      <div className="bg-surface-page lg:flex lg:min-h-screen">
        <SideMenu
          label={t('menu')}
          openLabel={t('open_menu')}
          closeLabel={tBusiness('close')}
          items={PAGES.map(({ key, href }) => ({
            key,
            href,
            label: t(key),
            active: isActive(href, pathname),
          }))}
          linkComponent={PanelLink}
        />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </RequireAdmin>
  );
}
