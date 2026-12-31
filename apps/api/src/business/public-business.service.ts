import { Injectable } from '@nestjs/common';
import {
  type BusinessCard,
  BusinessCardSchema,
  type BusinessQuery,
  type Paginated,
  type PublicBusinessDetails,
  PublicBusinessDetailsSchema,
} from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { notFound } from '../common/errors';
import { EmployeeRepository } from '../employee/employee.repository';
import { MediaRepository } from '../media/media.repository';
import { ProcedureRepository } from '../procedure/procedure.repository';
import { ProcedureService } from '../procedure/procedure.service';
import { BusinessLocationRepository } from './business-location.repository';
import { BusinessSearchRepository } from './business-search.repository';
import { BusinessWorkingHourRepository } from './business-working-hour.repository';
import { BusinessRepository } from './business.repository';

const KIND_ORDER = ['LOGO', 'COVER', 'GALLERY'];

/** What anybody may read, without an account. The answers never depend on who asks. */
@Injectable()
export class PublicBusinessService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly procedures: ProcedureService,
    private readonly businessRepository: BusinessRepository,
    private readonly businessSearchRepository: BusinessSearchRepository,
    private readonly businessLocationRepository: BusinessLocationRepository,
    private readonly businessWorkingHourRepository: BusinessWorkingHourRepository,
    private readonly procedureRepository: ProcedureRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly mediaRepository: MediaRepository,
  ) {}

  /**
   * Published businesses by place, category and text, nearest first with `near`. Three queries
   * whatever the size of the page. An unknown city, district, category or word finds nothing.
   * With `ids` only those businesses are looked at.
   */
  public async search(query: BusinessQuery, ids?: string[]): Promise<Paginated<BusinessCard>> {
    const { manager } = this.dataSource;
    const { items, total } = await this.businessSearchRepository.search(manager, query, ids);
    const found_ids = items.map((item) => item.id);
    const [images, procedures] = await Promise.all([
      this.businessSearchRepository.findCardImages(manager, found_ids),
      this.businessSearchRepository.findCardProcedures(manager, found_ids, query.category),
    ]);
    return {
      items: items.map((item) =>
        BusinessCardSchema.parse({
          ...item,
          image: images.find((image) => image.owner_id === item.id) ?? null,
          procedures: procedures.filter((procedure) => procedure.business_id === item.id),
        }),
      ),
      total,
      page: query.page,
      page_size: query.page_size,
    };
  }

  /**
   * The public details by the current or an earlier address. The answer has the current slug, so
   * the page can lead there.
   */
  public async details(slug: string): Promise<PublicBusinessDetails> {
    const { manager } = this.dataSource;
    const id = await this.idOf(slug);
    const [business, location, working_hours, procedures, employees, bookable] = await Promise.all([
      this.businessRepository.findPublished(manager, id),
      this.businessLocationRepository.findWithPlace(manager, id),
      this.businessWorkingHourRepository.findOfBusiness(manager, id),
      this.procedureRepository.findActive(manager, id),
      this.employeeRepository.findBookable(manager, id),
      this.procedures.listBookable(id),
    ]);
    // It may have been hidden since the address was looked up.
    if (!business || !location) throw notFound('Business');
    const media = await this.mediaRepository.findForBusinessPage(manager, id, {
      procedure_ids: procedures.map((procedure) => procedure.id),
      employee_ids: employees.map((employee) => employee.id),
    });
    const imagesOf = (owner_id: string) => media.filter((image) => image.owner_id === owner_id);
    return PublicBusinessDetailsSchema.parse({
      ...business,
      location,
      working_hours,
      images: imagesOf(id).sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)),
      procedures: procedures.map((procedure) => ({
        ...procedure,
        category: procedure.group!.category,
        images: imagesOf(procedure.id),
        is_bookable: bookable.some(({ id }) => id === procedure.id),
      })),
      employees: employees.map((employee) => ({
        ...employee,
        avatar: imagesOf(employee.id)[0] ?? null,
      })),
    });
  }

  /** The public business with this address now, or else the one that had it before. */
  public async idOf(slug: string): Promise<string> {
    const id = await this.businessRepository.findPublishedId(this.dataSource.manager, slug);
    if (!id) throw notFound('Business');
    return id;
  }
}
