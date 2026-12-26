import { type EntityManager, In, IsNull, Not } from 'typeorm';
import { unprocessable } from '../common/errors';
import { Employee, EmployeeProcedure, Procedure } from '../database/entities';

/** Refuses ids of another business, and of deleted or missing records. */
async function assertOfBusiness(
  manager: EntityManager,
  entity: typeof Employee | typeof Procedure,
  business_id: string,
  ids: string[],
): Promise<void> {
  const where = { id: In(ids), business_id, deleted_at: IsNull() };
  if (ids.length && (await manager.countBy<Employee | Procedure>(entity, where)) !== ids.length) {
    throw unprocessable('OTHER_BUSINESS', `Not every ${entity.name.toLowerCase()} is available`);
  }
}

/** Pairs that stay are not touched, so they keep their personal price and duration. */
async function replacePairs(
  manager: EntityManager,
  owner: Partial<EmployeeProcedure>,
  field: 'employee_id' | 'procedure_id',
  ids: string[],
): Promise<void> {
  await manager.delete(EmployeeProcedure, { ...owner, [field]: Not(In(ids)) });
  if (!ids.length) return;
  await manager
    .createQueryBuilder()
    .insert()
    .into(EmployeeProcedure)
    .values(ids.map((id) => ({ ...owner, [field]: id })))
    .orIgnore()
    .execute();
}

/** Makes these procedures the ones the employee performs. */
export async function setProcedures(
  manager: EntityManager,
  { id, business_id }: Employee,
  procedure_ids: string[],
): Promise<void> {
  await assertOfBusiness(manager, Procedure, business_id, procedure_ids);
  await replacePairs(manager, { employee_id: id }, 'procedure_id', procedure_ids);
}

/** Makes these employees the ones who perform the procedure. */
export async function setPerformers(
  manager: EntityManager,
  { id, business_id }: Procedure,
  employee_ids: string[],
): Promise<void> {
  await assertOfBusiness(manager, Employee, business_id, employee_ids);
  await replacePairs(manager, { procedure_id: id }, 'employee_id', employee_ids);
}
