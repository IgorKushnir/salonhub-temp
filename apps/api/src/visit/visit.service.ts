import { Injectable } from '@nestjs/common';
import {
  canReview,
  type ClientVisit,
  ClientVisitSchema,
  type Paginated,
  type VisitQuery,
} from '@salonhub/shared';
import {
  DataSource,
  type FindOptionsWhere,
  In,
  IsNull,
  LessThanOrEqual,
  MoreThan,
  Not,
} from 'typeorm';
import { Appointment, BusinessLocation, Employee, Review } from '../database/entities';

/**
 * The visits of a person who booked them online with their account. Never by a client record: it may
 * be linked by a phone or an email that was never proved.
 */
@Injectable()
export class VisitService {
  constructor(private readonly dataSource: DataSource) {}

  async list(
    user_id: string,
    { period, page, page_size }: VisitQuery,
    now = new Date(),
  ): Promise<Paginated<ClientVisit>> {
    const { manager } = this.dataSource;
    const own = { created_by: user_id, source: 'ONLINE' } as const;
    const upcoming = period === 'upcoming';
    const where: FindOptionsWhere<Appointment> | FindOptionsWhere<Appointment>[] = upcoming
      ? { ...own, status: 'SCHEDULED', ends_at: MoreThan(now) }
      : [
          { ...own, status: Not('SCHEDULED') },
          { ...own, status: 'SCHEDULED', ends_at: LessThanOrEqual(now) },
        ];
    const [visits, total] = await manager.findAndCount(Appointment, {
      where,
      relations: { business: true, employee: true, procedure: true },
      order: { starts_at: upcoming ? 'ASC' : 'DESC', id: 'ASC' },
      take: page_size,
      skip: (page - 1) * page_size,
    });
    const businesses = In([...new Set(visits.map((visit) => visit.business_id))]);
    const [locations, reviews, jobs] = await Promise.all([
      manager.find(BusinessLocation, {
        where: { business_id: businesses },
        relations: { city: true },
      }),
      manager.findBy(Review, { appointment_id: In(visits.map((visit) => visit.id)) }),
      manager.findBy(Employee, { user_id, business_id: businesses, deleted_at: IsNull() }),
    ]);

    const items = visits.map((visit) => {
      const business = visit.business!;
      const review = reviews.find(({ appointment_id }) => appointment_id === visit.id);
      const replied = review && review.reply_deleted_at === null;
      return ClientVisitSchema.parse({
        ...visit,
        starts_at: visit.starts_at.toISOString(),
        ends_at: visit.ends_at.toISOString(),
        business: {
          name: business.name,
          timezone: business.timezone,
          slug: business.status === 'PUBLISHED' ? business.slug : null,
          location: locations.find(({ business_id }) => business_id === business.id) ?? null,
        },
        review: review
          ? {
              ...review,
              created_at: review.created_at.toISOString(),
              reply_text: replied ? review.reply_text : null,
              replied_at: replied ? (review.replied_at?.toISOString() ?? null) : null,
            }
          : null,
        can_review:
          !review &&
          !business.deleted_at &&
          canReview(visit, now) &&
          !jobs.some(({ business_id }) => business_id === business.id),
      });
    });
    return { items, total, page, page_size };
  }
}
