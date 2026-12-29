import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';

/** The localized link for the menus of the shared components, which know a path as a string. */
export function AppLink({ href, ...props }: Omit<ComponentProps<'a'>, 'href'> & { href: string }) {
  // A path with a value in it has to be given as parts, to get its name in the language.
  const business_id = /^\/businesses\/(?!new$)([^/]+)$/.exec(href)?.[1];
  const target = business_id
    ? { pathname: '/businesses/[business_id]', params: { business_id } }
    : href;
  return <Link {...props} href={target as ComponentProps<typeof Link>['href']} />;
}
