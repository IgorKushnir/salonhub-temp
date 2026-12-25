'use client';

import { useEffect, useRef } from 'react';
import { loadScript } from '../../utils/script';

interface GoogleIdentity {
  initialize(options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string>): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}

export const GOOGLE_SCRIPT = 'https://accounts.google.com/gsi/client';

export interface GoogleSignInButtonProps {
  clientId: string;
  /** BCP 47 language of the button's accessible name. */
  locale: string;
  /** Receives the signed ID token. Not called when the person closes the window. */
  onToken: (id_token: string) => void;
  /** The script could not be loaded. */
  onError?: () => void;
}

/** Google allows only a button it renders itself, so this is a container for it. */
export function GoogleSignInButton({
  clientId,
  locale,
  onToken,
  onError,
}: GoogleSignInButtonProps) {
  const container = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onToken, onError });
  useEffect(() => {
    handlers.current = { onToken, onError };
  });

  useEffect(() => {
    let active = true;
    loadScript(GOOGLE_SCRIPT).then(
      () => {
        const google = window.google?.accounts.id;
        if (!active || !google || !container.current) return;
        google.initialize({
          client_id: clientId,
          callback: ({ credential }) => handlers.current.onToken(credential),
        });
        container.current.replaceChildren();
        google.renderButton(container.current, {
          type: 'icon',
          shape: 'square',
          size: 'large',
          locale,
        });
      },
      () => active && handlers.current.onError?.(),
    );
    return () => {
      active = false;
    };
  }, [clientId, locale]);

  return <div ref={container} data-testid="google-sign-in" className="size-10" />;
}
