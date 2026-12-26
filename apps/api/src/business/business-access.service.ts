import { Injectable } from '@nestjs/common';
import { DataSource, IsNull } from 'typeorm';
import { notFound } from '../common/errors';
import { Employee } from '../database/entities';
import type { Actor } from '../employee/permissions';

/** The one place that decides who works in a business. What a role may do: `permissions.ts`. */
@Injectable()
export class BusinessAccessService {
  constructor(private readonly dataSource: DataSource) {}

  /**
   * The user's employee record in the business. Strangers get 404 and not 403, so that nobody can
   * find out which businesses exist; a deleted business is gone for its staff too.
   */
  async actor(
    user_id: string,
    business_id: string,
    manager = this.dataSource.manager,
  ): Promise<Actor> {
    const employee = await manager.findOne(Employee, {
      where: { user_id, business_id, business: { deleted_at: IsNull() } },
      // One person may have several records; the roles sort alphabetically by their rights.
      order: { role: 'DESC' },
    });
    if (!employee) throw notFound('Business');
    return { employee_id: employee.id, role: employee.role };
  }
}
