'use client';

import { buttonClasses } from '@salonhub/shared/components';
import { useLocale } from 'next-intl';
import type { ReactNode } from 'react';
import { getPathname, Link } from '@/i18n/navigation';
import { useSignedIn } from '@/lib/session';

/** Leads to the form of a new business. A visitor signs in first and comes back to it. */
export function RegisterLink({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const href = useSignedIn()
    ? ('/businesses/new' as const)
    : {
        pathname: '/login' as const,
        query: { redirect: getPathname({ locale, href: '/businesses/new' }) },
      };
  return (
    <Link href={href} className={`${buttonClasses({ size: 'l' })} hover:text-white`}>
      {children}
    </Link>
  );
}
