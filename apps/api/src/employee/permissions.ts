import type { EmployeeRole } from '@salonhub/shared';
import { conflict, forbidden } from '../common/errors';
import type { Actor, EmployeeTarget } from './types/permissions.types';

/** Staff, procedures, clients and business settings: owners and managers. */
export function assertCanManage(actor: Actor): void {
  if (actor.role === 'EMPLOYEE') throw forbidden('Only an owner or a manager can do this');
}

/** Deleting the business. */
export function assertIsOwner(actor: Actor): void {
  if (actor.role !== 'OWNER') throw forbidden('Only the owner can do this');
}

/** Employees manage only their own schedule and appointments. */
export function assertCanManageSchedule(actor: Actor, employee_id: string): void {
  if (actor.role === 'EMPLOYEE' && actor.employee_id !== employee_id) {
    throw forbidden("You cannot change a colleague's schedule");
  }
}

/** Employees change only their own hours, and nobody but the owner changes the owner's record. */
export function assertCanEditEmployee(
  actor: Actor,
  target: EmployeeTarget,
  update: { role?: EmployeeRole; is_active?: boolean; weekly_hours?: unknown },
): void {
  assertCanManageSchedule(actor, target.id);
  if (actor.role === 'EMPLOYEE' && Object.keys(update).some((field) => field !== 'weekly_hours')) {
    throw forbidden('You can change only your working hours');
  }
  assertNotOwnerOfOthers(actor, target);
  // A form may send values that stay the same.
  const demoted = update.role !== undefined && update.role !== target.role;
  if (actor.employee_id === target.id && (demoted || update.is_active === false)) {
    throw ownRecord('You cannot change your own role or switch yourself off');
  }
}

export function assertCanDeleteEmployee(actor: Actor, target: EmployeeTarget): void {
  assertCanManage(actor);
  assertNotOwnerOfOthers(actor, target);
  if (actor.employee_id === target.id) throw ownRecord('You cannot delete your own record');
}

function assertNotOwnerOfOthers(actor: Actor, target: EmployeeTarget): void {
  if (target.role === 'OWNER' && actor.role !== 'OWNER') {
    throw forbidden("Only the owner can change the owner's record");
  }
}

const ownRecord = (message: string) => conflict('OWN_RECORD', message);
