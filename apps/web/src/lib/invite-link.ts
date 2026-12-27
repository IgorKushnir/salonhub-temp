import { locales, routing } from '@salonhub/internationalization';

const PATHNAME = '/invite/[token]';

/**
 * Token of the employee invite behind a localized address of this site, such as the page to return
 * to after registration. `null` for any other address, also for an invite of an admin.
 */
export function inviteTokenOf(address: string | null): string | null {
  const path = address?.split(/[?#]/)[0];
  for (const locale of locales) {
    const prefix = `/${locale}${routing.pathnames[PATHNAME][locale].replace('[token]', '')}`;
    const token = path?.startsWith(prefix) ? path.slice(prefix.length) : '';
    if (/^[\w-]+$/.test(token)) return token;
  }
  return null;
}
