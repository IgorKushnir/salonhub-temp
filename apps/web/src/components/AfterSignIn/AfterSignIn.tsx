'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import { openAddress, safeRedirect } from '@/lib/redirect';
import { useSignedIn } from '@/lib/session';

/** Query of the links between the sign-in pages, so that the page to return to is not lost. */
export function useRedirectQuery(): { redirect: string } | undefined {
  const redirect = useSearchParams().get('redirect');
  return redirect ? { redirect } : undefined;
}

/**
 * Leaves a sign-in page as soon as there is a session, whichever way it started: a form, a
 * provider, another tab, or because the person was signed in already.
 */
export function AfterSignIn() {
  const signedIn = useSignedIn();
  const redirect = useSearchParams().get('redirect');
  const router = useRouter();

  useEffect(() => {
    if (!signedIn) return;
    const address = safeRedirect(redirect, window.location.origin);
    if (address) openAddress(address);
    else router.replace('/');
  }, [signedIn, redirect, router]);

  return null;
}
