import { Injectable } from '@nestjs/common';
import {
  type AdminBusinessDetails,
  AdminBusinessDetailsSchema,
  type AdminBusinessItem,
  AdminBusinessItemSchema,
  type Paginated,
  type ReviewDecision,
} from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { BusinessLocationRepository } from '../business/business-location.repository';
import { missingForReview } from '../business/business-rules';
import { BusinessWorkingHourRepository } from '../business/business-working-hour.repository';
import { BusinessRepository } from '../business/business.repository';
import { BusinessService } from '../business/business.service';
import { ModerationEventRepository } from '../business/moderation-event.repository';
import { notFound } from '../common/errors';
import { EmployeeProcedureRepository } from '../employee/employee-procedure.repository';
import { EmployeeRepository } from '../employee/employee.repository';
import { ProcedureRepository } from '../procedure/procedure.repository';
import type { PaginationDto } from './dto/admin.dto';

const isoTime = (date: Date) => date.toISOString();

/**
 * What admins may see of a business. The `ForAdmin` queries read only the columns that are
 * shown, and the contracts drop everything else, so contacts and clients never get here.
 */
@Injectable()
export class AdminBusinessService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly businesses: BusinessService,
    private readonly businessRepository: BusinessRepository,
    private readonly businessLocationRepository: BusinessLocationRepository,
    private readonly businessWorkingHourRepository: BusinessWorkingHourRepository,
    private readonly procedureRepository: ProcedureRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly employeeProcedureRepository: EmployeeProcedureRepository,
    private readonly moderationEventRepository: ModerationEventRepository,
  ) {}

  /** The longest waiting first. */
  public async listWaiting({
    page,
    page_size,
  }: PaginationDto): Promise<Paginated<AdminBusinessItem>> {
    const { manager } = this.dataSource;
    const total = await this.businessRepository.countWaiting(manager);
    const rows = await this.businessRepository.findWaitingPage(manager, { page, page_size });
    const items = rows.map((row) =>
      AdminBusinessItemSchema.parse({ ...row, submitted_at: isoTime(row.submitted_at) }),
    );
    return { items, total, page, page_size };
  }

  /** Any business that was ever sent for approval. A first draft is the owner's private work. */
  public async details(id: string): Promise<AdminBusinessDetails> {
    const { manager } = this.dataSource;
    const business = await this.businessRepository.findForAdmin(manager, id);
    if (!business) throw notFound('Business');
    const [location, working_hours, procedures, employees, events, review_parts] =
      await Promise.all([
        this.businessLocationRepository.findForAdmin(manager, id),
        this.businessWorkingHourRepository.findOfBusiness(manager, id),
        this.procedureRepository.findForAdmin(manager, id),
        this.employeeRepository.findForAdmin(manager, id),
        this.moderationEventRepository.findOfBusiness(manager, id),
        this.businessRepository.findReviewParts(manager, id),
      ]);
    const performers = await this.employeeProcedureRepository.findBetween(
      manager,
      procedures.map((procedure) => procedure.id),
      employees.map((employee) => employee.id),
    );
    return AdminBusinessDetailsSchema.parse({
      ...business,
      category: business.category!.name,
      submitted_at: isoTime(business.submitted_at!),
      updated_at: isoTime(business.updated_at),
      location: location && {
        ...location,
        city: location.city!.name,
        district: location.district?.name ?? null,
      },
      working_hours,
      procedures: procedures.map((procedure) => ({
        ...procedure,
        category: procedure.group!.category,
        employee_ids: performers
          .filter(({ procedure_id }) => procedure_id === procedure.id)
          .map(({ employee_id }) => employee_id),
      })),
      employees,
      decisions: events.map((event) => ({ ...event, created_at: isoTime(event.created_at) })),
      missing_for_review: missingForReview(review_parts),
    });
  }

  /** The new version of the business, with the decision. */
  public async decide(
    admin_id: string,
    id: string,
    { updated_at, ...decision }: ReviewDecision,
  ): Promise<AdminBusinessDetails> {
    if (!(await this.businessRepository.wasSubmitted(this.dataSource.manager, id)))
      throw notFound('Business');
    await this.businesses.moderate(id, admin_id, decision, updated_at);
    return this.details(id);
  }
}
