'use client';

import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';
import { useSignedIn } from '@/lib/session';

/**
 * Where "Add a business" leads: the form for a signed-in user, the page about SalonHub for
 * businesses for a visitor. Also for the built HTML, which search engines read.
 */
export function useAddBusinessHref() {
  return useSignedIn() ? ('/businesses/new' as const) : ('/for-business' as const);
}

export function AddBusinessLink(props: Omit<ComponentProps<typeof Link>, 'href'>) {
  return <Link {...props} href={useAddBusinessHref()} />;
}
