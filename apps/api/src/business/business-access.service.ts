import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { notFound } from '../common/errors';
import { Business } from '../database/entities';
import { EmployeeRepository } from '../employee/employee.repository';
import type { Actor } from '../employee/types/permissions.types';
import { BusinessRepository } from './business.repository';

/** The one place that decides who works in a business. What a role may do: `permissions.ts`. */
@Injectable()
export class BusinessAccessService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly businessRepository: BusinessRepository,
    private readonly employeeRepository: EmployeeRepository,
  ) {}

  /**
   * The user's employee record in the business. Strangers and inactive employees get 404 and not
   * 403, so that nobody can find out which businesses exist; a deleted business is gone for its
   * staff too.
   */
  public async actor(
    user_id: string,
    business_id: string,
    manager = this.dataSource.manager,
  ): Promise<Actor> {
    const employee = await this.employeeRepository.findActor(manager, user_id, business_id);
    if (!employee) throw notFound('Business');
    return { employee_id: employee.id, role: employee.role };
  }

  /**
   * The same for a change of the staff, the procedures or the clients. Such changes of one business
   * wait for each other until the end of the transaction, so an employee and a procedure that refer
   * to each other cannot block one another. Bookings do not wait.
   */
  public async enter(
    manager: EntityManager,
    user_id: string,
    business_id: string,
  ): Promise<{ actor: Actor; business: Business }> {
    // A stranger must not be able to hold the lock.
    await this.actor(user_id, business_id, manager);
    const business = await this.lock(manager, business_id);
    // The rights may have changed while waiting.
    return { actor: await this.actor(user_id, business_id, manager), business };
  }

  /** The same for a booking. Bookings do not wait for each other, but the business stays. */
  public async enterBooking(
    manager: EntityManager,
    user_id: string,
    business_id: string,
  ): Promise<{ actor: Actor; business: Business }> {
    const actor = await this.actor(user_id, business_id, manager);
    return { actor, business: await this.lock(manager, business_id, 'for_key_share') };
  }

  public async lock(
    manager: EntityManager,
    business_id: string,
    mode: 'for_no_key_update' | 'for_key_share' = 'for_no_key_update',
  ): Promise<Business> {
    const business = await this.businessRepository.lockById(manager, business_id, mode);
    if (!business) throw notFound('Business');
    return business;
  }
}
