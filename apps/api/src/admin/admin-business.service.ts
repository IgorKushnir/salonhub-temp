import { Injectable } from '@nestjs/common';
import {
  type AdminBusinessDetails,
  AdminBusinessDetailsSchema,
  type AdminBusinessItem,
  AdminBusinessItemSchema,
  type Paginated,
  type ReviewDecision,
} from '@salonhub/shared';
import { DataSource, In, IsNull, Not } from 'typeorm';
import { BusinessService } from '../business/business.service';
import { findMissingForReview } from '../business/review-readiness';
import { notFound } from '../common/errors';
import {
  Business,
  BusinessLocation,
  BusinessWorkingHour,
  Employee,
  EmployeeProcedure,
  ModerationEvent,
  Procedure,
} from '../database/entities';
import type { PaginationDto } from './dto/admin.dto';

const person = { id: true, first_name: true, last_name: true } as const;
const node = { id: true, name: true } as const;
const isoTime = (date: Date) => date.toISOString();

/**
 * What admins may see of a business. The queries read only the columns that are shown, and the
 * contracts drop everything else, so contacts and clients never get here.
 */
@Injectable()
export class AdminBusinessService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly businesses: BusinessService,
  ) {}

  /** The longest waiting first. */
  async listWaiting({ page, page_size }: PaginationDto): Promise<Paginated<AdminBusinessItem>> {
    const { manager } = this.dataSource;
    const total = await manager.countBy(Business, { status: 'PENDING_REVIEW' });
    const rows = (await manager.query(
      `SELECT "business"."id", "business"."name", "business"."type", "business"."submitted_at",
         "category"."name" AS "category", "city"."name" AS "city",
         EXISTS (
           SELECT 1 FROM "moderation_events" AS "event"
           WHERE "event"."business_id" = "business"."id" AND "event"."action" = 'APPROVE'
         ) AS "approved_before"
       FROM "businesses" AS "business"
       JOIN "categories" AS "category" ON "category"."id" = "business"."category_id"
       LEFT JOIN "business_locations" AS "location" ON "location"."business_id" = "business"."id"
       LEFT JOIN "cities" AS "city" ON "city"."id" = "location"."city_id"
       WHERE "business"."status" = 'PENDING_REVIEW'
       ORDER BY "business"."submitted_at", "business"."id"
       LIMIT $1 OFFSET $2`,
      [page_size, (page - 1) * page_size],
    )) as { submitted_at: Date }[];
    const items = rows.map((row) =>
      AdminBusinessItemSchema.parse({ ...row, submitted_at: isoTime(row.submitted_at) }),
    );
    return { items, total, page, page_size };
  }

  /** Any business that was ever sent for approval. A first draft is the owner's private work. */
  async details(id: string): Promise<AdminBusinessDetails> {
    const { manager } = this.dataSource;
    const business = await manager.findOne(Business, {
      where: { id, deleted_at: IsNull(), submitted_at: Not(IsNull()) },
      relations: { owner: true, category: true },
      select: {
        id: true,
        slug: true,
        name: true,
        type: true,
        description: true,
        phones: true,
        social_links: true,
        currency: true,
        timezone: true,
        status: true,
        submitted_at: true,
        updated_at: true,
        owner: person,
        category: node,
      },
    });
    if (!business) throw notFound('Business');
    const where = { business_id: id };
    const [location, working_hours, procedures, employees, events, missing_for_review] =
      await Promise.all([
        manager.findOne(BusinessLocation, {
          where,
          relations: { city: true, district: true },
          select: {
            id: true,
            address: true,
            directions_note: true,
            geo: true,
            city: node,
            district: node,
          },
        }),
        manager.find(BusinessWorkingHour, { where, order: { weekday: 'ASC' } }),
        manager.find(Procedure, {
          where: { ...where, deleted_at: IsNull() },
          relations: { group: { category: true } },
          select: {
            id: true,
            name: true,
            duration_min: true,
            price: true,
            price_type: true,
            status: true,
            online_booking: true,
            group: {
              ...node,
              sort: true,
              slug: true,
              category: { ...node, sort: true, slug: true },
            },
          },
          order: {
            group: { category: { sort: 'ASC', slug: 'ASC' }, sort: 'ASC', slug: 'ASC' },
            name: 'ASC',
            id: 'ASC',
          },
        }),
        manager.find(Employee, {
          where: { ...where, deleted_at: IsNull() },
          select: { ...person, position: true, role: true, is_active: true, bookable: true },
          order: { first_name: 'ASC', last_name: 'ASC', id: 'ASC' },
        }),
        manager.find(ModerationEvent, {
          where,
          relations: { admin: true },
          select: { id: true, action: true, reason: true, created_at: true, admin: person },
          order: { created_at: 'DESC', id: 'ASC' },
        }),
        findMissingForReview(manager, id),
      ]);
    const performers = await manager.findBy(EmployeeProcedure, {
      procedure_id: In(procedures.map((procedure) => procedure.id)),
      employee_id: In(employees.map((employee) => employee.id)),
    });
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
      missing_for_review,
    });
  }

  /** The new version of the business, with the decision. */
  async decide(
    admin_id: string,
    id: string,
    { updated_at, ...decision }: ReviewDecision,
  ): Promise<AdminBusinessDetails> {
    const sent = { id, submitted_at: Not(IsNull()) };
    if (!(await this.dataSource.manager.existsBy(Business, sent))) throw notFound('Business');
    await this.businesses.moderate(id, admin_id, decision, updated_at);
    return this.details(id);
  }
}
