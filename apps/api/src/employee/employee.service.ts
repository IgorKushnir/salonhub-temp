import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { notFound, unprocessable } from '../common/errors';
import { Employee, EmployeeProcedure, Procedure } from '../database/entities';
import type { AssignProcedureDto } from './dto/employee.dto';

@Injectable()
export class EmployeeService {
  constructor(private readonly dataSource: DataSource) {}

  /** Assigns a procedure of the employee's own business, with optional overrides. */
  async assignProcedure(dto: AssignProcedureDto): Promise<void> {
    const { manager } = this.dataSource;
    const employee = await manager.findOneBy(Employee, { id: dto.employee_id });
    if (!employee) throw notFound('Employee');
    const procedure = await manager.findOneBy(Procedure, { id: dto.procedure_id });
    if (!procedure) throw notFound('Procedure');
    if (employee.business_id !== procedure.business_id) {
      throw unprocessable('OTHER_BUSINESS', 'The procedure belongs to another business');
    }
    await manager.insert(EmployeeProcedure, dto);
  }
}
