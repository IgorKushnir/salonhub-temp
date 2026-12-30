import { Injectable } from '@nestjs/common';
import { type StaffEmployee, StaffEmployeeSchema, type WeeklyHour } from '@salonhub/shared';
import { DataSource, type EntityManager, In, IsNull, MoreThan } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { notFound, unprocessable } from '../common/errors';
import {
  Appointment,
  Employee,
  EmployeeInvite,
  EmployeeProcedure,
  EmployeeShiftTemplate,
  Procedure,
  Review,
} from '../database/entities';
import { MediaService } from '../media/media.service';
import { refuseConflicts } from '../schedule/conflicts';
import { setProcedures } from './assignments';
import type { AssignProcedureDto, CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee.dto';
import { toInviteView } from './invite-view';
import { endPendingInvite } from './pending-invite';
import {
  type Actor,
  assertCanDeleteEmployee,
  assertCanEditEmployee,
  assertCanManage,
} from './permissions';

@Injectable()
export class EmployeeService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly media: MediaService,
  ) {}

  /** All employees, active and inactive, the owner first and then by name. */
  async list(user_id: string, business_id: string): Promise<StaffEmployee[]> {
    const { manager } = this.dataSource;
    const actor = await this.access.actor(user_id, business_id);
    const employees = await manager.find(Employee, {
      where: { business_id, deleted_at: IsNull() },
      order: { first_name: 'ASC', last_name: 'ASC', id: 'ASC' },
    });
    const ownerFirst = (employee: Employee) => (employee.role === 'OWNER' ? 0 : 1);
    return this.views(
      manager,
      actor,
      employees.sort((a, b) => ownerFirst(a) - ownerFirst(b)),
    );
  }

  async get(user_id: string, business_id: string, id: string): Promise<StaffEmployee> {
    const { manager } = this.dataSource;
    const actor = await this.access.actor(user_id, business_id);
    return this.view(manager, actor, business_id, id);
  }

  /** Saves the employee with their procedures and hours, or nothing. */
  create(user_id: string, business_id: string, dto: CreateEmployeeDto): Promise<StaffEmployee> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const { procedure_ids = [], weekly_hours = [], ...fields } = dto;
      const employee = await manager.save(manager.create(Employee, { ...fields, business_id }));
      await setProcedures(manager, employee, procedure_ids);
      await this.setWeeklyHours(manager, employee.id, weekly_hours);
      return this.view(manager, actor, business_id, employee.id);
    });
  }

  /** Saves only the given parts; a given set replaces the previous one. */
  update(
    user_id: string,
    business_id: string,
    id: string,
    dto: UpdateEmployeeDto,
    now = new Date(),
  ): Promise<StaffEmployee> {
    return this.dataSource.transaction(async (manager) => {
      const { actor, business } = await this.access.enter(manager, user_id, business_id);
      const employee = await this.lock(manager, business_id, id);
      assertCanEditEmployee(actor, employee, dto);
      const { procedure_ids, weekly_hours, ...fields } = dto;
      if (fields.bookable === false && employee.role === 'OWNER' && business.type === 'MASTER') {
        throw unprocessable('MASTER_MUST_BE_BOOKABLE', 'A solo master is always bookable');
      }
      if (fields.is_active === false && employee.is_active) {
        await this.refuseUpcoming(manager, id, now);
        await endPendingInvite(manager, id, now);
      }
      if (Object.keys(fields).length) await manager.update(Employee, id, fields);
      if (procedure_ids) await setProcedures(manager, employee, procedure_ids);
      if (weekly_hours) await this.setWeeklyHours(manager, id, weekly_hours);
      return this.view(manager, actor, business_id, id);
    });
  }

  /**
   * Removes an employee without history. Otherwise the record is marked as deleted, because
   * appointments and reviews show the name.
   */
  async remove(user_id: string, business_id: string, id: string, now = new Date()): Promise<void> {
    const files = await this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const employee = await this.lock(manager, business_id, id);
      assertCanDeleteEmployee(actor, employee);
      await this.refuseUpcoming(manager, id, now);
      const history =
        (await manager.existsBy(Appointment, { employee_id: id })) ||
        (await manager.existsBy(Review, { employee_id: id }));
      if (!history) {
        // Everything else is removed by cascades.
        const keys = await this.media.detachAll(manager, 'EMPLOYEE', [id]);
        await manager.delete(Employee, id);
        return keys;
      }
      await manager.delete(EmployeeProcedure, { employee_id: id });
      await endPendingInvite(manager, id, now);
      await manager.update(Employee, id, { is_active: false, deleted_at: now });
      return [];
    });
    await this.media.removeFiles(files);
  }

  /** Assigns a procedure of the employee's own business, with optional overrides. */
  async assignProcedure(dto: AssignProcedureDto): Promise<void> {
    const { manager } = this.dataSource;
    const find = (entity: typeof Employee | typeof Procedure, id: string) =>
      manager.findOneBy<Employee | Procedure>(entity, { id, deleted_at: IsNull() });
    const employee = await find(Employee, dto.employee_id);
    if (!employee) throw notFound('Employee');
    const procedure = await find(Procedure, dto.procedure_id);
    if (!procedure) throw notFound('Procedure');
    if (employee.business_id !== procedure.business_id) {
      throw unprocessable('OTHER_BUSINESS', 'The procedure belongs to another business');
    }
    await manager.insert(EmployeeProcedure, dto);
  }

  /** The lock also blocks new appointments of the employee. */
  private async lock(manager: EntityManager, business_id: string, id: string): Promise<Employee> {
    const employee = await manager.findOne(Employee, {
      where: { id, business_id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
    if (!employee) throw notFound('Employee');
    return employee;
  }

  private async refuseUpcoming(manager: EntityManager, employee_id: string, now: Date) {
    refuseConflicts(
      await manager.find(Appointment, {
        where: { employee_id, status: 'SCHEDULED', starts_at: MoreThan(now) },
        order: { starts_at: 'ASC' },
      }),
    );
  }

  private async setWeeklyHours(manager: EntityManager, employee_id: string, hours: WeeklyHour[]) {
    await manager.delete(EmployeeShiftTemplate, { employee_id });
    if (hours.length) {
      await manager.insert(
        EmployeeShiftTemplate,
        hours.map((day) => ({ ...day, employee_id })),
      );
    }
  }

  private async view(
    manager: EntityManager,
    actor: Actor,
    business_id: string,
    id: string,
  ): Promise<StaffEmployee> {
    const employee = await manager.findOneBy(Employee, { id, business_id, deleted_at: IsNull() });
    const [view] = employee ? await this.views(manager, actor, [employee]) : [];
    if (!view) throw notFound('Employee');
    return view;
  }

  private async views(
    manager: EntityManager,
    actor: Actor,
    employees: Employee[],
  ): Promise<StaffEmployee[]> {
    const employee_id = In(employees.map((employee) => employee.id));
    const assignments = await manager.find(EmployeeProcedure, {
      where: { employee_id },
      order: { procedure_id: 'ASC' },
    });
    const hours = await manager.find(EmployeeShiftTemplate, {
      where: { employee_id },
      order: { weekday: 'ASC', start: 'ASC' },
    });
    const invites =
      actor.role === 'EMPLOYEE'
        ? []
        : await manager.find(EmployeeInvite, {
            where: { employee_id },
            order: { created_at: 'DESC', id: 'ASC' },
          });
    return employees.map((employee) => {
      const own = (row: { employee_id: string }) => row.employee_id === employee.id;
      const newest = invites.find(own);
      return StaffEmployeeSchema.parse({
        ...employee,
        procedure_ids: assignments.filter(own).map((assignment) => assignment.procedure_id),
        weekly_hours: hours.filter(own),
        invite: newest ? toInviteView(newest) : null,
      });
    });
  }
}
