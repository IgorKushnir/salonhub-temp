import type { InviteStatus } from '../schemas/employee';

export const INVITE_TTL_DAYS = 7;

export function inviteExpiresAt(issued_at: Date): Date {
  return new Date(issued_at.getTime() + INVITE_TTL_DAYS * 86_400_000);
}

/** The status an invite really has at `now`. Only a `PENDING` one can be accepted. */
export function resolveInviteStatus(
  invite: { status: InviteStatus; expires_at: Date },
  now: Date,
): InviteStatus {
  return invite.status === 'PENDING' && now >= invite.expires_at ? 'EXPIRED' : invite.status;
}
