import { Injectable } from '@nestjs/common';
import { type StaffProcedure, StaffProcedureSchema } from '@salonhub/shared';
import { DataSource, type EntityManager, In, IsNull } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { findOtherGroup } from '../catalog-suggestion/other-group';
import { notFound, unprocessable } from '../common/errors';
import {
  Appointment,
  CatalogSuggestion,
  Employee,
  EmployeeProcedure,
  Procedure,
  ProcedureGroup,
} from '../database/entities';
import { setPerformers } from '../employee/assignments';
import { type Actor, assertCanManage } from '../employee/permissions';
import { MediaService } from '../media/media.service';
import type { CreateProcedureDto, UpdateProcedureDto } from './dto/procedure.dto';

const groupNotAvailable = () => unprocessable('GROUP_NOT_AVAILABLE', 'The group is not available');

type Placement = Pick<Procedure, 'group_id' | 'suggestion_id'>;

@Injectable()
export class ProcedureService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly media: MediaService,
  ) {}

  /** All procedures in every status, ordered by category, group and name. */
  async list(user_id: string, business_id: string): Promise<StaffProcedure[]> {
    const actor = await this.access.actor(user_id, business_id);
    return this.views(this.dataSource.manager, actor, { business_id });
  }

  async get(user_id: string, business_id: string, id: string): Promise<StaffProcedure> {
    const actor = await this.access.actor(user_id, business_id);
    return this.view(this.dataSource.manager, actor, business_id, id);
  }

  /** Saves an active procedure with its performers, or nothing. */
  create(user_id: string, business_id: string, dto: CreateProcedureDto): Promise<StaffProcedure> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const { employee_ids = [], group_id, suggestion_id, ...fields } = dto;
      const placement = await this.place(manager, business_id, { group_id, suggestion_id });
      const procedure = await manager.save(
        manager.create(Procedure, { ...fields, ...placement, business_id }),
      );
      await setPerformers(manager, procedure, employee_ids);
      return this.view(manager, actor, business_id, procedure.id);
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
      const { employee_ids, group_id, suggestion_id, ...rest } = dto;
      const fields: Partial<Procedure> = rest;
      if (group_id || suggestion_id) {
        const chosen = { group_id, suggestion_id };
        Object.assign(fields, await this.place(manager, business_id, chosen, procedure.group_id));
      }
      // A free procedure has no price, whether or not the request says so.
      if (fields.price_type === 'FREE') fields.price = null;
      if (Object.keys(fields).length) await manager.update(Procedure, id, fields);
      if (employee_ids) await setPerformers(manager, procedure, employee_ids);
      return this.view(manager, actor, business_id, id);
    });
  }

  /**
   * Removes a never-booked procedure; its assignments go with it. Otherwise the record is marked as
   * deleted, because appointments show its name. Upcoming visits still take place.
   */
  async remove(user_id: string, business_id: string, id: string, now = new Date()): Promise<void> {
    const files = await this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      await this.lock(manager, business_id, id);
      if (!(await manager.existsBy(Appointment, { procedure_id: id }))) {
        const keys = await this.media.detachAll(manager, 'PROCEDURE', [id]);
        await manager.delete(Procedure, id);
        return keys;
      }
      await manager.delete(EmployeeProcedure, { procedure_id: id });
      await manager.update(Procedure, id, { status: 'INACTIVE', deleted_at: now });
      return [];
    });
    await this.media.removeFiles(files);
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

  /**
   * Where a procedure belongs. A chosen group ends the wait for a suggestion. A waiting or rejected
   * suggestion leads to the group `other`, an approved one to its result. The current group stays
   * valid after admins switch it off.
   */
  private async place(
    manager: EntityManager,
    business_id: string,
    chosen: { group_id?: string; suggestion_id?: string },
    current_group_id?: string,
  ): Promise<Placement> {
    const placement = chosen.suggestion_id
      ? await this.placeBySuggestion(manager, business_id, chosen.suggestion_id)
      : { group_id: chosen.group_id!, suggestion_id: null };
    if (placement.group_id !== current_group_id) {
      await this.assertGroupAvailable(manager, placement.group_id);
    }
    return placement;
  }

  private async placeBySuggestion(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<Placement> {
    const suggestion = await manager.findOneBy(CatalogSuggestion, { id, business_id });
    const approved = suggestion?.status === 'APPROVED';
    const suggestion_id = approved ? null : id;
    if (suggestion?.result_group_id) {
      return { group_id: suggestion.result_group_id, suggestion_id };
    }
    const category_id =
      suggestion?.result_category_id ?? suggestion?.category_id ?? suggestion?.nearest_category_id;
    if (!category_id) {
      throw unprocessable('SUGGESTION_NOT_AVAILABLE', 'The suggestion cannot be used');
    }
    const other = await findOtherGroup(manager, category_id);
    if (!other) throw groupNotAvailable();
    return { group_id: other.id, suggestion_id };
  }

  private async assertGroupAvailable(manager: EntityManager, id: string): Promise<void> {
    const where = { id, is_active: true, category: { is_active: true } };
    if (!(await manager.existsBy(ProcedureGroup, where))) {
      throw groupNotAvailable();
    }
  }

  private async view(
    manager: EntityManager,
    actor: Actor,
    business_id: string,
    id: string,
  ): Promise<StaffProcedure> {
    const [procedure] = await this.views(manager, actor, { business_id, id });
    if (!procedure) throw notFound('Procedure');
    return procedure;
  }

  private async views(
    manager: EntityManager,
    { role }: Actor,
    where: { business_id: string; id?: string },
  ): Promise<StaffProcedure[]> {
    const procedures = await manager.find(Procedure, {
      where: { ...where, deleted_at: IsNull() },
      relations: { group: { category: true }, suggestion: true },
      order: {
        group: { category: { sort: 'ASC', slug: 'ASC' }, sort: 'ASC', slug: 'ASC' },
        name: 'ASC',
        id: 'ASC',
      },
    });
    const assignments = await manager.find(EmployeeProcedure, {
      where: { procedure_id: In(procedures.map((procedure) => procedure.id)) },
      order: { employee_id: 'ASC' },
    });
    return procedures.map((procedure) =>
      StaffProcedureSchema.parse({
        ...procedure,
        category: procedure.group!.category,
        // Only those who may read the suggestions of the business.
        suggestion: role === 'EMPLOYEE' ? null : procedure.suggestion,
        employee_ids: assignments
          .filter((assignment) => assignment.procedure_id === procedure.id)
          .map((assignment) => assignment.employee_id),
      }),
    );
  }
}
