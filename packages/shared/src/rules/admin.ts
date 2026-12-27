/** Shorter than for employees: this right covers all businesses. */
export const ADMIN_INVITE_TTL_HOURS = 48;

export function adminInviteExpiresAt(issued_at: Date): Date {
  return new Date(issued_at.getTime() + ADMIN_INVITE_TTL_HOURS * 3_600_000);
}
