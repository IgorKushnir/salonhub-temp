import type { PublicUser } from '../schemas/identity';

export const ACCESS_TOKEN_TTL_MINUTES = 15;
export const SESSION_TTL_DAYS = 30;

export function sessionExpiresAt(started_at: Date): Date {
  return new Date(started_at.getTime() + SESSION_TTL_DAYS * 86_400_000);
}

export function userDisplayName(user: Pick<PublicUser, 'first_name' | 'last_name'>): string {
  return [user.first_name, user.last_name].filter(Boolean).join(' ');
}

export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;

export function otpExpiresAt(issued_at: Date): Date {
  return new Date(issued_at.getTime() + OTP_TTL_MINUTES * 60_000);
}

export const OTP_RESEND_SECONDS = 60;
export const OTP_MAX_PER_HOUR = 5;

/** Seconds until one more code can be sent, given when the earlier ones were; 0 when at once. */
export function otpRetryAfterSeconds(sent_at: Date[], now: Date): number {
  const newest = sent_at.map((date) => date.getTime()).sort((a, b) => b - a);
  const latest = newest[0];
  const fifth = newest[OTP_MAX_PER_HOUR - 1];
  const free_at = Math.max(
    latest === undefined ? 0 : latest + OTP_RESEND_SECONDS * 1000,
    fifth === undefined ? 0 : fifth + 3_600_000,
  );
  return Math.max(0, Math.ceil((free_at - now.getTime()) / 1000));
}

export type OtpRejection = 'CONSUMED' | 'EXPIRED' | 'ATTEMPT_LIMIT' | 'WRONG_CODE';

/** Decides whether a submitted code is accepted. Returns `null` when it is. */
export function checkOtp(
  otp: { expires_at: Date; attempts: number; consumed_at: Date | null },
  code_matches: boolean,
  now: Date,
): OtpRejection | null {
  if (otp.consumed_at) return 'CONSUMED';
  if (now >= otp.expires_at) return 'EXPIRED';
  if (otp.attempts >= OTP_MAX_ATTEMPTS) return 'ATTEMPT_LIMIT';
  return code_matches ? null : 'WRONG_CODE';
}

export type RefreshDecision = 'ROTATE' | 'REJECT' | 'REVOKE_SESSION';

/**
 * Decides what to do with a refresh token presented for a known session. The session keeps only
 * the current token's hash, so any other token is an already-rotated one: possible theft.
 */
export function checkRefreshToken(
  session: { expires_at: Date; revoked_at: Date | null },
  token_matches: boolean,
  now: Date,
): RefreshDecision {
  if (session.revoked_at || !token_matches) return 'REVOKE_SESSION';
  return now >= session.expires_at ? 'REJECT' : 'ROTATE';
}
