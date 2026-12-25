'use client';

import { useEffect } from 'react';
import { loadScript } from '../../utils/script';

interface AppleResponse {
  authorization: { id_token: string };
  /** Only at the very first sign-in. */
  user?: { name?: { firstName?: string; lastName?: string } };
}

declare global {
  interface Window {
    AppleID?: {
      auth: {
        init(options: Record<string, string | boolean>): void;
        signIn(): Promise<AppleResponse>;
      };
    };
  }
}

export const APPLE_SCRIPT =
  'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';

/** The person closed the window; that is not an error. */
const CANCELLED = [
  'popup_closed_by_user',
  'user_cancelled_authorize',
  'user_trigger_new_signin_flow',
];

export interface AppleSignInButtonProps {
  clientId: string;
  /** Must be registered at Apple for the client id. */
  redirectUri: string;
  /** Accessible name. */
  label: string;
  onToken: (id_token: string, name: { first_name?: string; last_name?: string }) => void;
  onError?: () => void;
  disabled?: boolean;
}

/** Icon button that signs in with Apple in a popup. */
export function AppleSignInButton({
  clientId,
  redirectUri,
  label,
  onToken,
  onError,
  disabled,
}: AppleSignInButtonProps) {
  useEffect(() => {
    // Loaded in advance: a popup opened long after the click is blocked by browsers.
    loadScript(APPLE_SCRIPT).catch(() => {});
  }, []);

  const signIn = async () => {
    try {
      await loadScript(APPLE_SCRIPT);
      const { auth } = window.AppleID!;
      auth.init({ clientId, redirectURI: redirectUri, scope: 'name email', usePopup: true });
      const { authorization, user } = await auth.signIn();
      onToken(authorization.id_token, {
        first_name: user?.name?.firstName || undefined,
        last_name: user?.name?.lastName || undefined,
      });
    } catch (error) {
      const reason = (error as { error?: string } | null)?.error;
      if (!reason || !CANCELLED.includes(reason)) onError?.();
    }
  };

  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={() => void signIn()}
      className="flex size-10 cursor-pointer items-center justify-center rounded border border-border bg-white text-text-primary transition-colors duration-200 hover:bg-primary-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-default disabled:text-text-muted"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="currentColor">
        <path d="M16.4 12.7c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.1-.8-1.6 0-3.1.9-3.9 2.3-1.7 2.9-.4 7.2 1.2 9.5.8 1.2 1.7 2.4 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.7 1.3 0 2.1-1.2 2.9-2.3.9-1.3 1.3-2.6 1.3-2.7-.1 0-2.6-1-2.6-3.6zM14 5.6c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1.1.1 2.2-.5 2.8-1.3z" />
      </svg>
    </button>
  );
}
