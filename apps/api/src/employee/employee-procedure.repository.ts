import { Injectable } from '@nestjs/common';
import { type EntityManager, In, Not } from 'typeorm';
import { EmployeeProcedure } from '../database/entities';

/** Who performs which procedure, with personal prices and durations. */
@Injectable()
export class EmployeeProcedureRepository {
  public findPair(
    manager: EntityManager,
    employee_id: string,
    procedure_id: string,
  ): Promise<EmployeeProcedure | null> {
    return manager.findOneBy(EmployeeProcedure, { employee_id, procedure_id });
  }

  public findByProcedures(
    manager: EntityManager,
    procedure_ids: string[],
  ): Promise<EmployeeProcedure[]> {
    return manager.find(EmployeeProcedure, {
      where: { procedure_id: In(procedure_ids) },
      order: { employee_id: 'ASC' },
    });
  }

  public findByEmployees(
    manager: EntityManager,
    employee_ids: string[],
  ): Promise<EmployeeProcedure[]> {
    return manager.find(EmployeeProcedure, {
      where: { employee_id: In(employee_ids) },
      order: { procedure_id: 'ASC' },
    });
  }

  /** Only pairs in which both are in the lists. */
  public findBetween(
    manager: EntityManager,
    procedure_ids: string[],
    employee_ids: string[],
  ): Promise<EmployeeProcedure[]> {
    return manager.findBy(EmployeeProcedure, {
      procedure_id: In(procedure_ids),
      employee_id: In(employee_ids),
    });
  }

  /** Bookable performers with their employees, by name. */
  public findBookable(manager: EntityManager, procedure_id: string): Promise<EmployeeProcedure[]> {
    return manager.find(EmployeeProcedure, {
      where: { procedure_id, employee: { bookable: true, is_active: true } },
      relations: { employee: true },
      order: { employee: { first_name: 'ASC', last_name: 'ASC', id: 'ASC' } },
    });
  }

  public async create(manager: EntityManager, values: Partial<EmployeeProcedure>): Promise<void> {
    await manager.insert(EmployeeProcedure, values);
  }

  public replaceProcedures(
    manager: EntityManager,
    employee_id: string,
    procedure_ids: string[],
  ): Promise<void> {
    return this.replace(manager, { employee_id }, 'procedure_id', procedure_ids);
  }

  public replacePerformers(
    manager: EntityManager,
    procedure_id: string,
    employee_ids: string[],
  ): Promise<void> {
    return this.replace(manager, { procedure_id }, 'employee_id', employee_ids);
  }

  public async removeByEmployee(manager: EntityManager, employee_id: string): Promise<void> {
    await manager.delete(EmployeeProcedure, { employee_id });
  }

  public async removeByProcedure(manager: EntityManager, procedure_id: string): Promise<void> {
    await manager.delete(EmployeeProcedure, { procedure_id });
  }

  /** Pairs that stay are not touched, so they keep their personal price and duration. */
  private async replace(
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
}
