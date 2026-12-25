import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { conflict, notFound } from '../common/errors';
import { Appointment, Employee, EmployeeProcedure, Procedure } from '../database/entities';

@Injectable()
export class ProcedureService {
  constructor(private readonly dataSource: DataSource) {}

  /** Deletes a never-booked procedure; its employee assignments go with it (cascade). */
  async remove(id: string): Promise<void> {
    if (await this.dataSource.manager.existsBy(Appointment, { procedure_id: id })) {
      throw conflict('PROCEDURE_IN_USE', 'The procedure has appointments: deactivate it instead');
    }
    // A booking made in between is still caught by the foreign key and answered with 409.
    const { affected } = await this.dataSource.manager.delete(Procedure, id);
    if (!affected) throw notFound('Procedure');
  }

  /** What clients may book online: active, online, performed by a bookable employee. */
  listBookable(business_id: string): Promise<Procedure[]> {
    return this.dataSource
      .createQueryBuilder(Procedure, 'procedure')
      .where('procedure.business_id = :business_id', { business_id })
      .andWhere(`procedure.status = 'ACTIVE' AND procedure.online_booking`)
      .andWhere((qb) => {
        const performers = qb
          .subQuery()
          .select('1')
          .from(EmployeeProcedure, 'assignment')
          .innerJoin(Employee, 'employee', 'employee.id = assignment.employee_id')
          .where('assignment.procedure_id = procedure.id AND employee.bookable');
        return `EXISTS ${performers.getQuery()}`;
      })
      .orderBy('procedure.group_id')
      .addOrderBy('procedure.id')
      .getMany();
  }
}
