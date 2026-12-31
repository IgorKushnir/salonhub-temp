import { Injectable } from '@nestjs/common';
import {
  canReview,
  type ClientVisit,
  ClientVisitSchema,
  type Paginated,
  type VisitQuery,
} from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { AppointmentRepository } from '../appointment/appointment.repository';
import { BusinessLocationRepository } from '../business/business-location.repository';
import { EmployeeRepository } from '../employee/employee.repository';
import { ReviewRepository } from '../review/review.repository';

/**
 * The visits of a person who booked them online with their account. Never by a client record: it may
 * be linked by a phone or an email that was never proved.
 */
@Injectable()
export class VisitService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly appointmentRepository: AppointmentRepository,
    private readonly businessLocationRepository: BusinessLocationRepository,
    private readonly reviewRepository: ReviewRepository,
    private readonly employeeRepository: EmployeeRepository,
  ) {}

  public async list(
    user_id: string,
    { period, page, page_size }: VisitQuery,
    now = new Date(),
  ): Promise<Paginated<ClientVisit>> {
    const { manager } = this.dataSource;
    const [visits, total] = await this.appointmentRepository.findPageOfBooker(
      manager,
      user_id,
      { period, page, page_size },
      now,
    );
    const visit_ids = visits.map((visit) => visit.id);
    const business_ids = [...new Set(visits.map((visit) => visit.business_id))];
    const [locations, reviews, jobs] = await Promise.all([
      this.businessLocationRepository.findByBusinesses(manager, business_ids),
      this.reviewRepository.findByAppointments(manager, visit_ids),
      this.employeeRepository.findOfUser(manager, user_id, business_ids),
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
