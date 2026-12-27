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
    <nav aria-label={t('label')} className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      {signedIn ? (
        <>
          <AdminLink />
          <Link href="/businesses">{t('businesses')}</Link>
          <Link href="/visits">{t('visits')}</Link>
          <Link href="/profile">{t('profile')}</Link>
        </>
      ) : (
        <Link
          href="/login"
          className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-text-primary transition-colors duration-200 hover:bg-primary-50"
        >
          {t('login')}
        </Link>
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
