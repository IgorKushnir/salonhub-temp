import { Injectable } from '@nestjs/common';
import { type EntityManager, In, LessThanOrEqual } from 'typeorm';
import { EmployeeInvite } from '../database/entities';

@Injectable()
export class EmployeeInviteRepository {
  /** With the employee and the business. */
  public findByToken(manager: EntityManager, token_hash: string): Promise<EmployeeInvite | null> {
    return manager.findOne(EmployeeInvite, {
      where: { token_hash },
      relations: { employee: { business: true } },
    });
  }

  /** Newest first. */
  public findByEmployees(
    manager: EntityManager,
    employee_ids: string[],
  ): Promise<EmployeeInvite[]> {
    return manager.find(EmployeeInvite, {
      where: { employee_id: In(employee_ids) },
      order: { created_at: 'DESC', id: 'ASC' },
    });
  }

  public create(manager: EntityManager, values: Partial<EmployeeInvite>): Promise<EmployeeInvite> {
    return manager.save(manager.create(EmployeeInvite, values));
  }

  public async accept(manager: EntityManager, id: string): Promise<void> {
    await manager.update(EmployeeInvite, id, { status: 'ACCEPTED' });
  }

  /** Makes the current link of an employee invalid. `false` when there is none. */
  public async endPending(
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

  public async revokePending(manager: EntityManager, employee_ids: string[]): Promise<void> {
    await manager.update(
      EmployeeInvite,
      { employee_id: In(employee_ids), status: 'PENDING' },
      { status: 'REVOKED' },
    );
  }
}
