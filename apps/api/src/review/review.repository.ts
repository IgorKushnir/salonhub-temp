import { Injectable } from '@nestjs/common';
import { type EntityManager, type FindOptionsWhere, In, IsNull, Not } from 'typeorm';
import type { PageParams } from '../common/types/query.types';
import { Review } from '../database/entities';

const RELATIONS = { user: true, employee: true, appointment: { procedure: true } } as const;
const NEWEST = { created_at: 'DESC', id: 'ASC' } as const;

/** Published reviews that nobody sees an answer to. */
const unansweredOf = (business_id: string): FindOptionsWhere<Review>[] => [
  { business_id, status: 'PUBLISHED', reply_text: IsNull() },
  { business_id, status: 'PUBLISHED', reply_deleted_at: Not(IsNull()) },
];

/** Pages are newest first, with the author, the employee and the procedure of each review. */
@Injectable()
export class ReviewRepository {
  public findById(manager: EntityManager, id: string): Promise<Review | null> {
    return manager.findOneBy(Review, { id });
  }

  public getById(manager: EntityManager, id: string): Promise<Review> {
    return manager.findOneByOrFail(Review, { id });
  }

  public findByAppointments(manager: EntityManager, appointment_ids: string[]): Promise<Review[]> {
    return manager.findBy(Review, { appointment_id: In(appointment_ids) });
  }

  public findPublishedPage(
    manager: EntityManager,
    business_id: string,
    { employee_id, ...page }: PageParams & { employee_id?: string },
  ): Promise<[Review[], number]> {
    const where = {
      business_id,
      status: 'PUBLISHED',
      ...(employee_id && { employee_id }),
    } as const;
    return this.findPage(manager, where, page);
  }

  /** Hidden ones too, with the businesses. */
  public findPageOfUser(
    manager: EntityManager,
    user_id: string,
    page: PageParams,
  ): Promise<[Review[], number]> {
    return this.findPage(manager, { user_id }, page, { business: true });
  }

  /** Hidden ones too, unless only the unanswered are asked for. */
  public findPageOfBusiness(
    manager: EntityManager,
    business_id: string,
    { unanswered, ...page }: PageParams & { unanswered?: boolean },
  ): Promise<[Review[], number]> {
    return this.findPage(manager, unanswered ? unansweredOf(business_id) : { business_id }, page);
  }

  public countUnanswered(manager: EntityManager, business_id: string): Promise<number> {
    return manager.count(Review, { where: unansweredOf(business_id) });
  }

  public async findPublishedRatings(
    manager: EntityManager,
    business_id: string,
  ): Promise<number[]> {
    const reviews = await manager.find(Review, {
      select: { id: true, rating: true },
      where: { business_id, status: 'PUBLISHED' },
    });
    return reviews.map(({ rating }) => rating);
  }

  public existsFor(
    manager: EntityManager,
    owner: { business_id: string } | { employee_id: string } | { user_id: string },
  ): Promise<boolean> {
    return manager.existsBy(Review, owner);
  }

  public lockInBusiness(
    manager: EntityManager,
    business_id: string,
    id: string,
  ): Promise<Review | null> {
    return manager.findOne(Review, {
      where: { id, business_id },
      lock: { mode: 'for_no_key_update' },
    });
  }

  public create(manager: EntityManager, values: Partial<Review>): Promise<Review> {
    return manager.save(manager.create(Review, values));
  }

  public async update(manager: EntityManager, id: string, values: Partial<Review>): Promise<void> {
    await manager.update(Review, id, values);
  }

  private findPage(
    manager: EntityManager,
    where: FindOptionsWhere<Review> | FindOptionsWhere<Review>[],
    { page, page_size }: PageParams,
    relations: { business?: true } = {},
  ): Promise<[Review[], number]> {
    return manager.findAndCount(Review, {
      where,
      relations: { ...RELATIONS, ...relations },
      order: NEWEST,
      take: page_size,
      skip: (page - 1) * page_size,
    });
  }
}
