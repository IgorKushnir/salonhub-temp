import type { EmployeeRole } from '@salonhub/shared';
import { Injectable } from '@nestjs/common';
import { type EntityManager, In, IsNull, Not } from 'typeorm';
import { Employee } from '../database/entities';

const BY_NAME = { first_name: 'ASC', last_name: 'ASC', id: 'ASC' } as const;

@Injectable()
export class EmployeeRepository {
  public findById(manager: EntityManager, id: string): Promise<Employee | null> {
    return manager.findOneBy(Employee, { id, deleted_at: IsNull() });
  }

  /** Also deleted ones, because history shows their names. */
  public findByIds(manager: EntityManager, ids: string[]): Promise<Employee[]> {
    return manager.findBy(Employee, { id: In(ids) });
  }

  public findInBusiness(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<Employee | null> {
    return manager.findOneBy(Employee, { id, business_id, deleted_at: IsNull() });
  }

  /** Also a deleted one, with the business. */
  public findWithBusiness(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<Employee | null> {
    return manager.findOne(Employee, {
      where: { id, business_id },
      relations: { business: true },
    });
  }

  /** The record of a user who may work in the business now. */
  public findActor(
    manager: EntityManager,
    user_id: string,
    business_id: string,
  ): Promise<Employee | null> {
    return manager.findOneBy(Employee, {
      user_id,
      business_id,
      is_active: true,
      business: { deleted_at: IsNull() },
    });
  }

  public findOfBusiness(manager: EntityManager, business_id: string): Promise<Employee[]> {
    return manager.find(Employee, {
      where: { business_id, deleted_at: IsNull() },
      order: BY_NAME,
    });
  }

  /** Only the columns that admins may see. */
  public findForAdmin(manager: EntityManager, business_id: string): Promise<Employee[]> {
    return manager.find(Employee, {
      where: { business_id, deleted_at: IsNull() },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        position: true,
        role: true,
        is_active: true,
        bookable: true,
      },
      order: BY_NAME,
    });
  }

  public findBookable(manager: EntityManager, business_id: string): Promise<Employee[]> {
    return manager.find(Employee, {
      where: { business_id, bookable: true, is_active: true, deleted_at: IsNull() },
      order: BY_NAME,
    });
  }

  /** Active staff with these roles, with their accounts. */
  public findActiveByRoles(
    manager: EntityManager,
    business_id: string,
    roles: EmployeeRole[],
  ): Promise<Employee[]> {
    return manager.find(Employee, {
      where: { business_id, role: In(roles), is_active: true },
      relations: { user: true },
    });
  }

  /** Active records of the user in businesses of other people, with the businesses by name. */
  public findJobs(manager: EntityManager, user_id: string): Promise<Employee[]> {
    return manager.find(Employee, {
      where: { user_id, is_active: true, role: Not('OWNER'), business: { deleted_at: IsNull() } },
      relations: { business: true },
      order: { business: { name: 'ASC', id: 'ASC' } },
    });
  }

  /** Records of the user in these businesses, inactive ones too. */
  public findOfUser(
    manager: EntityManager,
    user_id: string,
    business_ids: string[],
  ): Promise<Employee[]> {
    return manager.findBy(Employee, {
      user_id,
      business_id: In(business_ids),
      deleted_at: IsNull(),
    });
  }

  /** Every employee of the business, deleted ones too. */
  public async findAllIds(manager: EntityManager, business_id: string): Promise<string[]> {
    const employees = await manager.find(Employee, { where: { business_id } });
    return employees.map(({ id }) => id);
  }

  /** Also a deleted one. */
  public exists(manager: EntityManager, id: string): Promise<boolean> {
    return manager.existsBy(Employee, { id });
  }

  public existsInBusiness(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<boolean> {
    return manager.existsBy(Employee, { id, business_id, deleted_at: IsNull() });
  }

  public worksIn(manager: EntityManager, user_id: string, business_id: string): Promise<boolean> {
    return manager.existsBy(Employee, { business_id, user_id, deleted_at: IsNull() });
  }

  public countInBusiness(
    manager: EntityManager,
    business_id: string,
    ids: string[],
  ): Promise<number> {
    return manager.countBy(Employee, { id: In(ids), business_id, deleted_at: IsNull() });
  }

  /** The lock also blocks new appointments of the employee. */
  public lockInBusiness(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<Employee | null> {
    return manager.findOne(Employee, {
      where: { id, business_id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
  }

  public lockById(manager: EntityManager, id: string): Promise<Employee | null> {
    return manager.findOne(Employee, {
      where: { id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
  }

  /**
   * Always in the order of the ids: visits that swap employees would otherwise wait for each other
   * in the constraint against double booking.
   */
  public lockForBooking(
    manager: EntityManager,
    business_id: string,
    ids: string[],
  ): Promise<Employee[]> {
    return manager.find(Employee, {
      where: { id: In(ids), business_id },
      order: { id: 'ASC' },
      lock: { mode: 'for_no_key_update' },
    });
  }

  public create(manager: EntityManager, values: Partial<Employee>): Promise<Employee> {
    return manager.save(manager.create(Employee, values));
  }

  public async update(
    manager: EntityManager,
    id: string,
    values: Partial<Employee>,
  ): Promise<void> {
    await manager.update(Employee, id, values);
  }

  public async makeOwnerBookable(manager: EntityManager, business_id: string): Promise<void> {
    await manager.update(Employee, { business_id, role: 'OWNER' }, { bookable: true });
  }

  public async unlinkUser(manager: EntityManager, user_id: string): Promise<void> {
    await manager.update(Employee, { user_id }, { user_id: null });
  }

  public async remove(manager: EntityManager, id: string): Promise<void> {
    await manager.delete(Employee, id);
  }
}
