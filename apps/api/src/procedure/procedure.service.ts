import { Injectable } from '@nestjs/common';
import { type StaffProcedure, StaffProcedureSchema } from '@salonhub/shared';
import { DataSource, type EntityManager, In, IsNull } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { notFound, unprocessable } from '../common/errors';
import {
  Appointment,
  Employee,
  EmployeeProcedure,
  Media,
  Procedure,
  ProcedureGroup,
} from '../database/entities';
import { setPerformers } from '../employee/assignments';
import { assertCanManage } from '../employee/permissions';
import type { CreateProcedureDto, UpdateProcedureDto } from './dto/procedure.dto';

@Injectable()
export class ProcedureService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
  ) {}

  /** All procedures in every status, ordered by category, group and name. */
  async list(user_id: string, business_id: string): Promise<StaffProcedure[]> {
    await this.access.actor(user_id, business_id);
    return this.views(this.dataSource.manager, { business_id });
  }

  async get(user_id: string, business_id: string, id: string): Promise<StaffProcedure> {
    await this.access.actor(user_id, business_id);
    return this.view(this.dataSource.manager, business_id, id);
  }

  /** Saves an active procedure with its performers, or nothing. */
  create(user_id: string, business_id: string, dto: CreateProcedureDto): Promise<StaffProcedure> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const { employee_ids = [], ...fields } = dto;
      await this.assertGroupAvailable(manager, fields.group_id);
      const procedure = await manager.save(manager.create(Procedure, { ...fields, business_id }));
      await setPerformers(manager, procedure, employee_ids);
      return this.view(manager, business_id, procedure.id);
    });
  }

  /** Saves only the given parts. Appointments keep the values they were booked with. */
  update(
    user_id: string,
    business_id: string,
    id: string,
    dto: UpdateProcedureDto,
  ): Promise<StaffProcedure> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const procedure = await this.lock(manager, business_id, id);
      const { employee_ids, ...fields } = dto;
      // The current group stays valid after admins switch it off.
      if (fields.group_id && fields.group_id !== procedure.group_id) {
        await this.assertGroupAvailable(manager, fields.group_id);
      }
      // A free procedure has no price, whether or not the request says so.
      if (fields.price_type === 'FREE') fields.price = null;
      if (Object.keys(fields).length) await manager.update(Procedure, id, fields);
      if (employee_ids) await setPerformers(manager, procedure, employee_ids);
      return this.view(manager, business_id, id);
    });
  }

  /**
   * Removes a never-booked procedure; its assignments go with it. Otherwise the record is marked as
   * deleted, because appointments show its name. Upcoming visits still take place.
   */
  remove(user_id: string, business_id: string, id: string, now = new Date()): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      await this.lock(manager, business_id, id);
      if (!(await manager.existsBy(Appointment, { procedure_id: id }))) {
        // Media has no foreign key to its owner.
        await manager.delete(Media, { owner_type: 'PROCEDURE', owner_id: id });
        await manager.delete(Procedure, id);
        return;
      }
      await manager.delete(EmployeeProcedure, { procedure_id: id });
      await manager.update(Procedure, id, { status: 'INACTIVE', deleted_at: now });
    });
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
          .where('assignment.procedure_id = procedure.id')
          .andWhere('employee.bookable AND employee.is_active');
        return `EXISTS ${performers.getQuery()}`;
      })
      .orderBy('procedure.group_id')
      .addOrderBy('procedure.id')
      .getMany();
  }

  /** The lock also blocks new appointments of the procedure. */
  private async lock(manager: EntityManager, business_id: string, id: string): Promise<Procedure> {
    const procedure = await manager.findOne(Procedure, {
      where: { id, business_id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
    if (!procedure) throw notFound('Procedure');
    return procedure;
  }

  private async assertGroupAvailable(manager: EntityManager, id: string): Promise<void> {
    const where = { id, is_active: true, category: { is_active: true } };
    if (!(await manager.existsBy(ProcedureGroup, where))) {
      throw unprocessable('GROUP_NOT_AVAILABLE', 'The group is not available');
    }
  }

  private async view(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<StaffProcedure> {
    const [procedure] = await this.views(manager, { business_id, id });
    if (!procedure) throw notFound('Procedure');
    return procedure;
  }

  private async views(
    manager: EntityManager,
    where: { business_id: string; id?: string },
  ): Promise<StaffProcedure[]> {
    const procedures = await manager.find(Procedure, {
      where: { ...where, deleted_at: IsNull() },
      relations: { group: { category: true } },
      order: {
        group: { category: { sort: 'ASC', slug: 'ASC' }, sort: 'ASC', slug: 'ASC' },
        name: 'ASC',
        id: 'ASC',
      },
    });
    const assignments = await manager.findBy(EmployeeProcedure, {
      procedure_id: In(procedures.map((procedure) => procedure.id)),
    });
    return procedures.map((procedure) =>
      StaffProcedureSchema.parse({
        ...procedure,
        category: procedure.group!.category,
        employee_ids: assignments
          .filter((assignment) => assignment.procedure_id === procedure.id)
          .map((assignment) => assignment.employee_id),
      }),
    );
  }
}
