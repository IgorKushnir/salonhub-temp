import type { EmployeeRole } from '@salonhub/shared';
import { forbidden } from '../common/errors';

/** The signed-in person's employee record in the business they are acting on. */
export interface Actor {
  employee_id: string;
  role: EmployeeRole;
}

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

/** Only the owner can give or take the owner role. */
export function assertCanChangeRole(actor: Actor, from: EmployeeRole, to: EmployeeRole): void {
  assertCanManage(actor);
  if ((from === 'OWNER' || to === 'OWNER') && actor.role !== 'OWNER') {
    throw forbidden('Only the owner can change the owner role');
  }
}
