import {
  type EmployeeInvite as InviteView,
  EmployeeInviteSchema,
  resolveInviteStatus,
} from '@salonhub/shared';
import type { EmployeeInvite } from '../database/entities';

/** An invite whose time is over is shown as expired although no job has marked it yet. */
export const toInviteView = (invite: EmployeeInvite, now = new Date()): InviteView =>
  EmployeeInviteSchema.parse({
    ...invite,
    status: inviteStatus(invite, now),
    expires_at: invite.expires_at.toISOString(),
    created_at: invite.created_at.toISOString(),
  });

export const inviteStatus = ({ status, expires_at }: EmployeeInvite, now: Date) =>
  resolveInviteStatus({ status, expires_at }, now);
