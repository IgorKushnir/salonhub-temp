import { Injectable } from '@nestjs/common';
import {
  type BusinessReviewPage,
  type BusinessReviewQuery,
  BusinessReviewSchema,
  canDeleteReply,
  canReview,
  type MyReview,
  type MyReviewQuery,
  MyReviewSchema,
  type Paginated,
  type PublicReview,
  PublicReviewSchema,
  recalculateRating,
  type Review as ReviewView,
  type ReviewQuery,
  ReviewSchema,
} from '@salonhub/shared';
import { DataSource, type EntityManager, type FindOptionsWhere, IsNull, Not } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { conflict, forbidden, notFound } from '../common/errors';
import { Appointment, Business, Employee, Review } from '../database/entities';
import { assertCanManage } from '../employee/permissions';
import type { CreateReviewDto, ModerateReviewDto, ReplyToReviewDto } from './dto/review.dto';

/**
 * Only the account that booked the visit online can review it, and only a visit that took place. A
 * client record is not enough: it may be linked to an account by a phone that was never proved.
 */
export function assertCanReview(
  user_id: string,
  appointment: Pick<Appointment, 'source' | 'created_by' | 'status' | 'ends_at'>,
  now: Date,
): void {
  if (appointment.source !== 'ONLINE' || appointment.created_by !== user_id) {
    throw forbidden('This is not your appointment');
  }
  if (!canReview(appointment, now)) throw notReviewable();
}

const notReviewable = () => conflict('APPOINTMENT_NOT_REVIEWABLE', 'This visit cannot be reviewed');

/** Published reviews that nobody sees an answer to. */
const unansweredOf = (business_id: string): FindOptionsWhere<Review>[] => [
  { business_id, status: 'PUBLISHED', reply_text: IsNull() },
  { business_id, status: 'PUBLISHED', reply_deleted_at: Not(IsNull()) },
];

const RELATIONS = { user: true, employee: true, appointment: { procedure: true } } as const;
const NEWEST = { created_at: 'DESC', id: 'ASC' } as const;

/** What a response shows of a stored review. A deleted reply is none. */
function toView({ user, employee, appointment, ...review }: Review) {
  const replied = review.reply_deleted_at === null && review.replied_at !== null;
  return {
    ...review,
    author: user!.deleted_at ? null : user,
    employee,
    procedure: appointment!.procedure,
    created_at: review.created_at.toISOString(),
    reply_text: replied ? review.reply_text : null,
    replied_at: replied ? review.replied_at!.toISOString() : null,
  };
}

@Injectable()
export class ReviewService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
  ) {}

  /** Published reviews, newest first. The caller has checked that the business is public. */
  async listPublic(
    business_id: string,
    { employee_id, page, page_size }: ReviewQuery,
  ): Promise<Paginated<PublicReview>> {
    const [reviews, total] = await this.dataSource.manager.findAndCount(Review, {
      where: { business_id, status: 'PUBLISHED', ...(employee_id && { employee_id }) },
      relations: RELATIONS,
      order: NEWEST,
      take: page_size,
      skip: (page - 1) * page_size,
    });
    const items = reviews.map((review) => PublicReviewSchema.parse(toView(review)));
    return { items, total, page, page_size };
  }

  /** What the account has written, hidden reviews too, newest first. */
  async listOwn(user_id: string, { page, page_size }: MyReviewQuery): Promise<Paginated<MyReview>> {
    const [reviews, total] = await this.dataSource.manager.findAndCount(Review, {
      where: { user_id },
      relations: { ...RELATIONS, business: true },
      order: NEWEST,
      take: page_size,
      skip: (page - 1) * page_size,
    });
    const items = reviews.map((review) => {
      const business = review.business!;
      return MyReviewSchema.parse({
        ...toView(review),
        visit_starts_at: review.appointment!.starts_at.toISOString(),
        business: {
          name: business.name,
          timezone: business.timezone,
          slug: business.status === 'PUBLISHED' ? business.slug : null,
        },
      });
    });
    return { items, total, page, page_size };
  }

  /** Every review of the business, hidden ones too, for its owner and managers. */
  async listForBusiness(
    user_id: string,
    business_id: string,
    { unanswered, page, page_size }: BusinessReviewQuery,
    now = new Date(),
  ): Promise<BusinessReviewPage> {
    assertCanManage(await this.access.actor(user_id, business_id));
    const { manager } = this.dataSource;
    const [[reviews, total], waiting] = await Promise.all([
      manager.findAndCount(Review, {
        where: unanswered ? unansweredOf(business_id) : { business_id },
        relations: RELATIONS,
        order: NEWEST,
        take: page_size,
        skip: (page - 1) * page_size,
      }),
      manager.count(Review, { where: unansweredOf(business_id) }),
    ]);
    const items = reviews.map((review) => {
      const view = toView(review);
      return BusinessReviewSchema.parse({
        ...view,
        visit_starts_at: review.appointment!.starts_at.toISOString(),
        can_delete_reply: view.replied_at !== null && canDeleteReply(review.replied_at!, now),
      });
    });
    return { items, total, page, page_size, unanswered: waiting };
  }

  async create(
    user_id: string,
    { appointment_id, rating, text }: CreateReviewDto,
    now = new Date(),
  ): Promise<ReviewView> {
    const review = await this.dataSource.transaction(async (manager) => {
      const found = await manager.findOneBy(Appointment, { id: appointment_id });
      if (!found) throw notFound('Appointment');
      const business = await this.lockBusiness(manager, found.business_id);
      // Read after the lock: a change of the status that was under way has finished.
      const appointment = await manager.findOneByOrFail(Appointment, { id: appointment_id });
      assertCanReview(user_id, appointment, now);
      const { business_id, employee_id } = appointment;
      if (business.deleted_at) throw notReviewable();
      if (await manager.existsBy(Employee, { business_id, user_id, deleted_at: IsNull() })) {
        throw forbidden('You cannot review a business where you work');
      }
      // A second review of the same visit violates the unique constraint and becomes a 409.
      const saved = await manager.save(
        manager.create(Review, { appointment_id, business_id, employee_id, user_id, rating, text }),
      );
      await this.updateRating(manager, business_id);
      return manager.findOneByOrFail(Review, { id: saved.id });
    });
    return ReviewSchema.parse(JSON.parse(JSON.stringify(review)));
  }

  /** Posts the business reply, or edits it; `replied_at` keeps the time of the first one. */
  async reply(
    user_id: string,
    business_id: string,
    id: string,
    { reply_text }: ReplyToReviewDto,
    now = new Date(),
  ): Promise<void> {
    await this.changeReply(user_id, business_id, id, async (manager, review) => {
      if (review.status === 'HIDDEN') {
        throw conflict('REVIEW_HIDDEN', 'A hidden review cannot be answered');
      }
      await manager.update(Review, id, {
        reply_text,
        replied_at: review.replied_at ?? now,
        reply_deleted_at: null,
      });
    });
  }

  /** Keeps the text, so that deleting and posting again does not give another 30 days. */
  async deleteReply(
    user_id: string,
    business_id: string,
    id: string,
    now = new Date(),
  ): Promise<void> {
    await this.changeReply(user_id, business_id, id, async (manager, review) => {
      if (!review.replied_at || review.reply_deleted_at) return;
      if (!canDeleteReply(review.replied_at, now)) {
        throw conflict('REPLY_NOT_DELETABLE', 'This reply can no longer be deleted');
      }
      await manager.update(Review, id, { reply_deleted_at: now });
    });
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

  /** Locks the review of this business, for the owner or a manager of it. */
  private async changeReply(
    user_id: string,
    business_id: string,
    id: string,
    change: (manager: EntityManager, review: Review) => Promise<void>,
  ): Promise<void> {
    assertCanManage(await this.access.actor(user_id, business_id));
    await this.dataSource.transaction(async (manager) => {
      const review = await manager.findOne(Review, {
        where: { id, business_id },
        lock: { mode: 'for_no_key_update' },
      });
      if (!review) throw notFound('Review');
      await change(manager, review);
    });
  }

  /** Serializes rating changes, so two reviews at once cannot overwrite each other's total. */
  private lockBusiness(manager: EntityManager, id: string): Promise<Business> {
    return manager.findOneOrFail(Business, { where: { id }, lock: { mode: 'pessimistic_write' } });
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
