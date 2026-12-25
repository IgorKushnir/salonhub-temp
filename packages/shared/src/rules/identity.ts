export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;

export function otpExpiresAt(issued_at: Date): Date {
  return new Date(issued_at.getTime() + OTP_TTL_MINUTES * 60_000);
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
