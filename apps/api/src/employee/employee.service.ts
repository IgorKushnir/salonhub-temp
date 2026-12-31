import { Injectable } from '@nestjs/common';
import { type StaffEmployee, StaffEmployeeSchema } from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { AppointmentRepository } from '../appointment/appointment.repository';
import { BusinessAccessService } from '../business/business-access.service';
import { notFound, unprocessable } from '../common/errors';
import { Employee } from '../database/entities';
import { MediaRepository } from '../media/media.repository';
import { ProcedureRepository } from '../procedure/procedure.repository';
import { ReviewRepository } from '../review/review.repository';
import { refuseConflicts } from '../schedule/conflicts';
import { ScheduleRepository } from '../schedule/schedule.repository';
import type { AssignProcedureDto, CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee.dto';
import { EmployeeInviteRepository } from './employee-invite.repository';
import { EmployeeProcedureRepository } from './employee-procedure.repository';
import { EmployeeRepository } from './employee.repository';
import { toInviteView } from './invite-view';
import { assertCanDeleteEmployee, assertCanEditEmployee, assertCanManage } from './permissions';
import type { Actor } from './types/permissions.types';

@Injectable()
export class EmployeeService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly employeeRepository: EmployeeRepository,
    private readonly employeeProcedureRepository: EmployeeProcedureRepository,
    private readonly employeeInviteRepository: EmployeeInviteRepository,
    private readonly procedureRepository: ProcedureRepository,
    private readonly scheduleRepository: ScheduleRepository,
    private readonly appointmentRepository: AppointmentRepository,
    private readonly reviewRepository: ReviewRepository,
    private readonly mediaRepository: MediaRepository,
  ) {}

  /** All employees, active and inactive, the owner first and then by name. */
  public async list(user_id: string, business_id: string): Promise<StaffEmployee[]> {
    const { manager } = this.dataSource;
    const actor = await this.access.actor(user_id, business_id);
    const employees = await this.employeeRepository.findOfBusiness(manager, business_id);
    const ownerFirst = (employee: Employee) => (employee.role === 'OWNER' ? 0 : 1);
    return this.views(
      manager,
      actor,
      employees.sort((a, b) => ownerFirst(a) - ownerFirst(b)),
    );
  }

  public async get(user_id: string, business_id: string, id: string): Promise<StaffEmployee> {
    const { manager } = this.dataSource;
    const actor = await this.access.actor(user_id, business_id);
    return this.view(manager, actor, business_id, id);
  }

  /** Saves the employee with their procedures and hours, or nothing. */
  public create(
    user_id: string,
    business_id: string,
    dto: CreateEmployeeDto,
  ): Promise<StaffEmployee> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const { procedure_ids = [], weekly_hours = [], ...fields } = dto;
      const employee = await this.employeeRepository.create(manager, { ...fields, business_id });
      await this.setProcedures(manager, employee, procedure_ids);
      await this.scheduleRepository.replaceWeeklyHours(manager, employee.id, weekly_hours);
      return this.view(manager, actor, business_id, employee.id);
    });
  }

  /** Saves only the given parts; a given set replaces the previous one. */
  public update(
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
        await this.employeeInviteRepository.endPending(manager, id, now);
      }
      if (Object.keys(fields).length) {
        await this.employeeRepository.update(manager, id, fields);
      }
      if (procedure_ids) await this.setProcedures(manager, employee, procedure_ids);
      if (weekly_hours) {
        await this.scheduleRepository.replaceWeeklyHours(manager, id, weekly_hours);
      }
      return this.view(manager, actor, business_id, id);
    });
  }

  /**
   * Removes an employee without history. Otherwise the record is marked as deleted, because
   * appointments and reviews show the name.
   */
  public remove(user_id: string, business_id: string, id: string, now = new Date()): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const employee = await this.lock(manager, business_id, id);
      assertCanDeleteEmployee(actor, employee);
      await this.refuseUpcoming(manager, id, now);
      const history =
        (await this.appointmentRepository.existsFor(manager, { employee_id: id })) ||
        (await this.reviewRepository.existsFor(manager, { employee_id: id }));
      if (!history) {
        // Media has no foreign key to its owner; everything else is removed by cascades.
        await this.mediaRepository.removeByOwners(manager, 'EMPLOYEE', [id]);
        await this.employeeRepository.remove(manager, id);
        return;
      }
      await this.employeeProcedureRepository.removeByEmployee(manager, id);
      await this.employeeInviteRepository.endPending(manager, id, now);
      await this.employeeRepository.update(manager, id, { is_active: false, deleted_at: now });
    });
  }

  /** Assigns a procedure of the employee's own business, with optional overrides. */
  public async assignProcedure(dto: AssignProcedureDto): Promise<void> {
    const { manager } = this.dataSource;
    const employee = await this.employeeRepository.findById(manager, dto.employee_id);
    if (!employee) throw notFound('Employee');
    const procedure = await this.procedureRepository.findById(manager, dto.procedure_id);
    if (!procedure) throw notFound('Procedure');
    if (employee.business_id !== procedure.business_id) {
      throw unprocessable('OTHER_BUSINESS', 'The procedure belongs to another business');
    }
    await this.employeeProcedureRepository.create(manager, dto);
  }

  /** The lock also blocks new appointments of the employee. */
  private async lock(manager: EntityManager, business_id: string, id: string): Promise<Employee> {
    const employee = await this.employeeRepository.lockInBusiness(manager, business_id, id);
    if (!employee) throw notFound('Employee');
    return employee;
  }

  private async refuseUpcoming(manager: EntityManager, employee_id: string, now: Date) {
    refuseConflicts(await this.appointmentRepository.findUpcoming(manager, { employee_id }, now));
  }

  /** Refuses procedures of another business, and deleted or missing ones. */
  private async setProcedures(
    manager: EntityManager,
    { id, business_id }: Employee,
    procedure_ids: string[],
  ): Promise<void> {
    const found = await this.procedureRepository.countInBusiness(
      manager,
      business_id,
      procedure_ids,
    );
    if (found !== procedure_ids.length) {
      throw unprocessable('OTHER_BUSINESS', 'Not every procedure is available');
    }
    await this.employeeProcedureRepository.replaceProcedures(manager, id, procedure_ids);
  }

  private async view(
    manager: EntityManager,
    actor: Actor,
    business_id: string,
    id: string,
  ): Promise<StaffEmployee> {
    const employee = await this.employeeRepository.findInBusiness(manager, business_id, id);
    const [view] = employee ? await this.views(manager, actor, [employee]) : [];
    if (!view) throw notFound('Employee');
    return view;
  }

  private async views(
    manager: EntityManager,
    actor: Actor,
    employees: Employee[],
  ): Promise<StaffEmployee[]> {
    const ids = employees.map((employee) => employee.id);
    const assignments = await this.employeeProcedureRepository.findByEmployees(manager, ids);
    const hours = await this.scheduleRepository.findWeeklyHours(manager, ids);
    const invites =
      actor.role === 'EMPLOYEE'
        ? []
        : await this.employeeInviteRepository.findByEmployees(manager, ids);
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
