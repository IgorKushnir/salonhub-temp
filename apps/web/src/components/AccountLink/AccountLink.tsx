'use client';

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
          <Link href="/businesses">{t('businesses')}</Link>
          <Link href="/profile">{t('profile')}</Link>
        </>
      ) : (
        <Link href="/login">{t('login')}</Link>
      )}
    </nav>
  );
}
