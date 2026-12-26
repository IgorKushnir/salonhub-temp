import { type EntityManager, LessThanOrEqual } from 'typeorm';
import { EmployeeInvite } from '../database/entities';

/** Makes the current link of an employee invalid. `false` when there is none. */
export async function endPendingInvite(
  manager: EntityManager,
  employee_id: string,
  now: Date,
): Promise<boolean> {
  const pending = { employee_id, status: 'PENDING' as const };
  await manager.update(
    EmployeeInvite,
    { ...pending, expires_at: LessThanOrEqual(now) },
    { status: 'EXPIRED' },
  );
  const { affected } = await manager.update(EmployeeInvite, pending, { status: 'REVOKED' });
  return Boolean(affected);
}
