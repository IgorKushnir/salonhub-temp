import { Injectable } from '@nestjs/common';
import { type StaffProcedure, StaffProcedureSchema } from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { AppointmentRepository } from '../appointment/appointment.repository';
import { BusinessAccessService } from '../business/business-access.service';
import { CatalogSuggestionRepository } from '../catalog-suggestion/catalog-suggestion.repository';
import { CatalogRepository } from '../catalog/catalog.repository';
import { notFound, unprocessable } from '../common/errors';
import { Procedure } from '../database/entities';
import { EmployeeProcedureRepository } from '../employee/employee-procedure.repository';
import { EmployeeRepository } from '../employee/employee.repository';
import { assertCanManage } from '../employee/permissions';
import type { Actor } from '../employee/types/permissions.types';
import { MediaRepository } from '../media/media.repository';
import type { CreateProcedureDto, UpdateProcedureDto } from './dto/procedure.dto';
import { ProcedureRepository } from './procedure.repository';
import type { Placement } from './types/procedure.types';

const groupNotAvailable = () => unprocessable('GROUP_NOT_AVAILABLE', 'The group is not available');

@Injectable()
export class ProcedureService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly procedureRepository: ProcedureRepository,
    private readonly employeeProcedureRepository: EmployeeProcedureRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly appointmentRepository: AppointmentRepository,
    private readonly catalogRepository: CatalogRepository,
    private readonly catalogSuggestionRepository: CatalogSuggestionRepository,
    private readonly mediaRepository: MediaRepository,
  ) {}

  /** All procedures in every status, ordered by category, group and name. */
  public async list(user_id: string, business_id: string): Promise<StaffProcedure[]> {
    const actor = await this.access.actor(user_id, business_id);
    return this.views(this.dataSource.manager, actor, { business_id });
  }

  public async get(user_id: string, business_id: string, id: string): Promise<StaffProcedure> {
    const actor = await this.access.actor(user_id, business_id);
    return this.view(this.dataSource.manager, actor, business_id, id);
  }

  /** Saves an active procedure with its performers, or nothing. */
  public create(
    user_id: string,
    business_id: string,
    dto: CreateProcedureDto,
  ): Promise<StaffProcedure> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const { employee_ids = [], group_id, suggestion_id, ...fields } = dto;
      const placement = await this.place(manager, business_id, { group_id, suggestion_id });
      const procedure = await this.procedureRepository.create(manager, {
        ...fields,
        ...placement,
        business_id,
      });
      await this.setPerformers(manager, procedure, employee_ids);
      return this.view(manager, actor, business_id, procedure.id);
    });
  }

  /** Saves only the given parts. Appointments keep the values they were booked with. */
  public update(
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
      if (Object.keys(fields).length) {
        await this.procedureRepository.update(manager, id, fields);
      }
      if (employee_ids) await this.setPerformers(manager, procedure, employee_ids);
      return this.view(manager, actor, business_id, id);
    });
  }

  /**
   * Removes a never-booked procedure; its assignments go with it. Otherwise the record is marked as
   * deleted, because appointments show its name. Upcoming visits still take place.
   */
  public remove(user_id: string, business_id: string, id: string, now = new Date()): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      await this.lock(manager, business_id, id);
      if (!(await this.appointmentRepository.existsFor(manager, { procedure_id: id }))) {
        // Media has no foreign key to its owner.
        await this.mediaRepository.removeByOwners(manager, 'PROCEDURE', [id]);
        await this.procedureRepository.remove(manager, id);
        return;
      }
      await this.employeeProcedureRepository.removeByProcedure(manager, id);
      await this.procedureRepository.update(manager, id, { status: 'INACTIVE', deleted_at: now });
    });
  }

  /** What clients may book online: active, online, performed by a bookable employee. */
  public listBookable(business_id: string): Promise<Procedure[]> {
    return this.procedureRepository.findBookable(this.dataSource.manager, business_id);
  }

  /** The lock also blocks new appointments of the procedure. */
  private async lock(manager: EntityManager, business_id: string, id: string): Promise<Procedure> {
    const procedure = await this.procedureRepository.lockInBusiness(manager, business_id, id);
    if (!procedure) throw notFound('Procedure');
    return procedure;
  }

  /** Refuses employees of another business, and deleted or missing ones. */
  private async setPerformers(
    manager: EntityManager,
    { id, business_id }: Procedure,
    employee_ids: string[],
  ): Promise<void> {
    const found = await this.employeeRepository.countInBusiness(manager, business_id, employee_ids);
    if (found !== employee_ids.length) {
      throw unprocessable('OTHER_BUSINESS', 'Not every employee is available');
    }
    await this.employeeProcedureRepository.replacePerformers(manager, id, employee_ids);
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
    const suggestion = await this.catalogSuggestionRepository.findInBusiness(
      manager,
      business_id,
      id,
    );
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
    const other = await this.catalogRepository.findOtherGroup(manager, category_id);
    if (!other) throw groupNotAvailable();
    return { group_id: other.id, suggestion_id };
  }

  private async assertGroupAvailable(manager: EntityManager, id: string): Promise<void> {
    if (!(await this.catalogRepository.existsActiveGroup(manager, id))) {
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
    const procedures = await this.procedureRepository.findOfBusiness(manager, where);
    const assignments = await this.employeeProcedureRepository.findByProcedures(
      manager,
      procedures.map((procedure) => procedure.id),
    );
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
