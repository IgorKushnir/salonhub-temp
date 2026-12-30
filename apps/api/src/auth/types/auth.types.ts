import type { AuthProvider } from '@salonhub/shared';
import type { JWTVerifyGetKey } from 'jose';

/** Who sent a request, and with which session. */
export interface Auth {
  user_id: string;
  session_id: string;
}

export interface AuthorizedRequest {
  headers: { authorization?: string };
  auth?: Auth;
}

export type ProviderKeys = Record<AuthProvider, JWTVerifyGetKey>;

export interface ProviderIdentity {
  subject: string;
  /** Only an email the provider itself has verified. */
  email: string | null;
  first_name: string | null;
  last_name: string | null;
}
