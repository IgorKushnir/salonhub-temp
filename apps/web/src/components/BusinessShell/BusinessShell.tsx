'use client';

import { Icon, type IconName, SideMenu, type SidebarLinkProps } from '@salonhub/shared/components';
import { useBusinessQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { AsideContext } from '@/components/PageSlots';
import { Link, usePathname } from '@/i18n/navigation';
import { useSignedIn } from '@/lib/session';

type Href = ComponentProps<typeof Link>['href'];

const ROOT = '/businesses/[business_id]';
/** The addresses of the sections; all of them have only the business in them. */
const SECTIONS = [
  { key: 'business', path: '', icon: 'briefcase', managersOnly: false },
  { key: 'calendar', path: '/calendar', icon: 'calendar', managersOnly: false },
  { key: 'appointments', path: '/appointments', icon: 'check', managersOnly: false },
  { key: 'clients', path: '/clients', icon: 'users', managersOnly: true },
  { key: 'reviews', path: '/reviews', icon: 'chat', managersOnly: true },
  { key: 'statistics', path: '/statistics', icon: 'chart', managersOnly: true },
] as const satisfies { key: string; path: string; icon: IconName; managersOnly: boolean }[];

/** Side menu of a business around its pages. */
export function BusinessShell({
  business_id,
  children,
}: {
  business_id: string;
  children: ReactNode;
}) {
  const signedIn = useSignedIn();
  const [aside, setAside] = useState<HTMLDivElement | null>(null);
  return (
    <AsideContext value={aside}>
      <div className="bg-surface-page lg:flex lg:min-h-screen">
        {signedIn ? <Menu business_id={business_id} asideRef={setAside} /> : null}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AsideContext>
  );
}

function Menu({
  business_id,
  asideRef,
}: {
  business_id: string;
  asideRef: (node: HTMLDivElement | null) => void;
}) {
  const t = useTranslations('business_menu');
  const tBusiness = useTranslations('business');
  const business = useBusinessQuery(business_id);
  const pathname: string = usePathname();
  if (!business.data) return null;
  const manages = business.data.my_role !== 'EMPLOYEE';
  const items = SECTIONS.filter((section) => manages || !section.managersOnly).map(
    ({ key, path, icon }) => ({
      key,
      // The pages of the profile belong to it, so it is active on all the others.
      href: `${ROOT}${path}`,
      label: t(key),
      icon: <Icon name={icon} />,
      path,
    }),
  );
  const current = items.find(({ path }) => path && pathname.startsWith(`${ROOT}${path}`));

  return (
    <SideMenu
      label={t('label')}
      openLabel={t('open')}
      closeLabel={tBusiness('close')}
      items={items.map((item) => ({
        ...item,
        active: current ? item === current : item.key === 'business',
      }))}
      linkComponent={({ href, ...props }: SidebarLinkProps) => (
        <Link
          href={{ pathname: href, params: { business_id } } as Href}
          {...(props as Omit<ComponentProps<'a'>, 'href'>)}
        />
      )}
      header={<div ref={asideRef} className="empty:hidden" />}
    />
  );
}
