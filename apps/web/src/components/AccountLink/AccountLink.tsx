'use client';

import { useMeQuery } from '@salonhub/shared/queries';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useSignedIn } from '@/lib/session';

/** Header links: the businesses and the profile for a signed-in user, login for a visitor. */
export function AccountLink() {
  const t = useTranslations('account');
  const signedIn = useSignedIn();
  if (signedIn === null) return null;
  return (
    <nav aria-label={t('label')} className="flex gap-4 text-sm">
      {signedIn ? (
        <>
          <AdminLink />
          <Link href="/businesses">{t('businesses')}</Link>
          <Link href="/visits">{t('visits')}</Link>
          <Link href="/profile">{t('profile')}</Link>
        </>
      ) : (
        <Link href="/login">{t('login')}</Link>
      )}
    </nav>
  );
}

/** Only an admin learns that there is a panel. */
function AdminLink() {
  const t = useTranslations('account');
  const me = useMeQuery();
  return me.data?.is_admin ? <Link href="/admin">{t('admin')}</Link> : null;
}
