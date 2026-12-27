import { Injectable } from '@nestjs/common';
import {
  type Paginated,
  type PublicReview,
  PublicReviewSchema,
  recalculateRating,
  type ReviewQuery,
} from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { conflict, forbidden, notFound } from '../common/errors';
import { Appointment, Business, Client, Review } from '../database/entities';
import { type Actor, assertCanManage } from '../employee/permissions';
import type { CreateReviewDto, ModerateReviewDto, ReplyToReviewDto } from './dto/review.dto';

/** Only the person who booked can review, and only a completed visit. */
export function assertCanReview(
  user_id: string,
  appointment: Pick<Appointment, 'status'>,
  client: Pick<Client, 'user_id'>,
): void {
  if (client.user_id !== user_id) throw forbidden('This is not your appointment');
  if (appointment.status !== 'COMPLETED') {
    throw conflict('APPOINTMENT_NOT_COMPLETED', 'Only a completed visit can be reviewed');
  }
}

@Injectable()
export class ReviewService {
  constructor(private readonly dataSource: DataSource) {}

  /** Published reviews, newest first. The caller has checked that the business is public. */
  async listPublic(
    business_id: string,
    { employee_id, page, page_size }: ReviewQuery,
  ): Promise<Paginated<PublicReview>> {
    const [reviews, total] = await this.dataSource.manager.findAndCount(Review, {
      where: { business_id, status: 'PUBLISHED', ...(employee_id && { employee_id }) },
      relations: { user: true, employee: true },
      order: { created_at: 'DESC', id: 'ASC' },
      take: page_size,
      skip: (page - 1) * page_size,
    });
    const items = reviews.map(({ user, created_at, replied_at, ...review }) =>
      PublicReviewSchema.parse({
        ...review,
        author: user!.deleted_at ? null : user,
        created_at: created_at.toISOString(),
        replied_at: replied_at?.toISOString() ?? null,
      }),
    );
    return { items, total, page, page_size };
  }

  create(user_id: string, { appointment_id, rating, text }: CreateReviewDto): Promise<Review> {
    return this.dataSource.transaction(async (manager) => {
      const appointment = await manager.findOneBy(Appointment, { id: appointment_id });
      if (!appointment) throw notFound('Appointment');
      const client = await manager.findOneByOrFail(Client, { id: appointment.client_id });
      assertCanReview(user_id, appointment, client);
      const { business_id, employee_id } = appointment;
      await this.lockBusiness(manager, business_id);
      // A second review of the same visit violates the unique constraint and becomes a 409.
      const review = await manager.save(
        manager.create(Review, { appointment_id, business_id, employee_id, user_id, rating, text }),
      );
      await this.updateRating(manager, business_id);
      return review;
    });
  }

  /** Posts the business reply, or edits it; `replied_at` keeps the time of the first one. */
  async reply(id: string, actor: Actor, { reply_text }: ReplyToReviewDto): Promise<void> {
    assertCanManage(actor);
    const review = await this.dataSource.manager.findOneBy(Review, { id });
    if (!review) throw notFound('Review');
    const replied_at = review.replied_at ?? new Date();
    await this.dataSource.manager.update(Review, id, { reply_text, replied_at });
  }

  moderate(id: string, { status, reason }: ModerateReviewDto): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const review = await manager.findOneBy(Review, { id });
      if (!review) throw notFound('Review');
      await this.lockBusiness(manager, review.business_id);
      await manager.update(Review, id, { status, moderation_reason: reason ?? null });
      await this.updateRating(manager, review.business_id);
    });
  }

  /** Serializes rating changes, so two reviews at once cannot overwrite each other's total. */
  private async lockBusiness(manager: EntityManager, id: string): Promise<void> {
    await manager.findOneOrFail(Business, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  private async updateRating(manager: EntityManager, business_id: string): Promise<void> {
    const reviews = await manager.find(Review, {
      select: { id: true, rating: true },
      where: { business_id, status: 'PUBLISHED' },
    });
    const totals = recalculateRating(reviews.map((review) => review.rating));
    await manager.update(Business, business_id, totals);
  }
}
