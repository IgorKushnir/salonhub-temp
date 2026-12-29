'use client';

import { type ReactNode, type RefObject, useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import { signingOut, useSignedIn } from '@/lib/session';

export interface RequireSignInProps {
  /** Set to true when the user signs out on purpose: then the home page opens and not login. */
  leaving?: RefObject<boolean>;
  children: ReactNode;
}

/**
 * Shows the content to a signed-in user and sends a visitor to login and back. The server cannot do
 * it, because it never sees the tokens.
 */
export function RequireSignIn({ leaving, children }: RequireSignInProps) {
  const signedIn = useSignedIn();
  const router = useRouter();

  useEffect(() => {
    if (signedIn) signingOut.current = false;
    if (signedIn !== false) return;
    if (leaving?.current || signingOut.current) router.replace('/');
    else {
      const redirect = window.location.pathname + window.location.search;
      router.replace({ pathname: '/login', query: { redirect } });
    }
  }, [signedIn, router, leaving]);

  return signedIn ? children : null;
}
