import { Injectable } from '@nestjs/common';
import type { BusinessStatus } from '@salonhub/shared';
import { type EntityManager, IsNull, Not } from 'typeorm';
import type { PageParams } from '../common/types/query.types';
import {
  Business,
  BusinessLocation,
  BusinessSlugRedirect,
  BusinessWorkingHour,
  Employee,
  Procedure,
} from '../database/entities';

@Injectable()
export class BusinessRepository {
  public findById(manager: EntityManager, id: string): Promise<Business | null> {
    return manager.findOneBy(Business, { id, deleted_at: IsNull() });
  }

  /** Also a deleted one. */
  public getById(manager: EntityManager, id: string): Promise<Business> {
    return manager.findOneByOrFail(Business, { id });
  }

  public getByEmployee(manager: EntityManager, employee_id: string): Promise<Business> {
    return manager
      .createQueryBuilder(Business, 'business')
      .innerJoin(Employee, 'employee', 'employee.business_id = business.id')
      .where('employee.id = :employee_id', { employee_id })
      .getOneOrFail();
  }

  /** With the category. */
  public findPublished(manager: EntityManager, id: string): Promise<Business | null> {
    return manager.findOne(Business, {
      where: { id, status: 'PUBLISHED' },
      relations: { category: true },
    });
  }

  /** The public business with this address now, or else the one that had it before. */
  public async findPublishedId(manager: EntityManager, slug: string): Promise<string | null> {
    const current = await manager.findOne(Business, {
      select: { id: true },
      where: { slug, status: 'PUBLISHED' },
    });
    if (current) return current.id;
    const earlier = await manager.findOneBy(BusinessSlugRedirect, {
      slug,
      business: { status: 'PUBLISHED' },
    });
    return earlier?.business_id ?? null;
  }

  /** In every status, newest first. */
  public findOwnedPage(
    manager: EntityManager,
    owner_id: string,
    { status, page, page_size }: PageParams & { status?: BusinessStatus },
  ): Promise<[Business[], number]> {
    return manager.findAndCount(Business, {
      where: { owner_id, deleted_at: IsNull(), ...(status && { status }) },
      order: { created_at: 'DESC', id: 'ASC' },
      take: page_size,
      skip: (page - 1) * page_size,
    });
  }

  public countWaiting(manager: EntityManager): Promise<number> {
    return manager.countBy(Business, { status: 'PENDING_REVIEW' });
  }

  /** What admins see of the waiting businesses, the longest waiting first. */
  public findWaitingPage(
    manager: EntityManager,
    { page, page_size }: PageParams,
  ): Promise<{ submitted_at: Date }[]> {
    return manager.query(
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
    );
  }

  /** A business that was ever sent for approval, with only the columns that admins may see. */
  public findForAdmin(manager: EntityManager, id: string): Promise<Business | null> {
    return manager.findOne(Business, {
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
        owner: { id: true, first_name: true, last_name: true },
        category: { id: true, name: true },
      },
    });
  }

  /** What an approval needs. See `missingForReview`. */
  public async findReviewParts(manager: EntityManager, business_id: string) {
    return {
      location: await manager.existsBy(BusinessLocation, { business_id }),
      working_hours: await manager.existsBy(BusinessWorkingHour, { business_id }),
      active_procedure: await manager.existsBy(Procedure, { business_id, status: 'ACTIVE' }),
    };
  }

  /** Also a deleted one. */
  public exists(manager: EntityManager, id: string): Promise<boolean> {
    return manager.existsBy(Business, { id });
  }

  public wasSubmitted(manager: EntityManager, id: string): Promise<boolean> {
    return manager.existsBy(Business, { id, submitted_at: Not(IsNull()) });
  }

  public existsOwned(manager: EntityManager, owner_id: string): Promise<boolean> {
    return manager.existsBy(Business, { owner_id, deleted_at: IsNull() });
  }

  public existsDeletedOwned(manager: EntityManager, owner_id: string): Promise<boolean> {
    return manager.existsBy(Business, { owner_id, deleted_at: Not(IsNull()) });
  }

  /**
   * Until the end of the transaction. `pessimistic_write` also blocks new rows that would refer to
   * the business, `for_no_key_update` only other changes of it, `for_key_share` only its removal.
   */
  public lockById(
    manager: EntityManager,
    id: string,
    mode: 'pessimistic_write' | 'for_no_key_update' | 'for_key_share',
  ): Promise<Business | null> {
    return manager.findOne(Business, { where: { id, deleted_at: IsNull() }, lock: { mode } });
  }

  /** Also a deleted one. Serializes changes of the rating. */
  public lockRating(manager: EntityManager, id: string): Promise<Business> {
    return manager.findOneOrFail(Business, { where: { id }, lock: { mode: 'pessimistic_write' } });
  }

  public create(manager: EntityManager, values: Partial<Business>): Promise<Business> {
    return manager.save(manager.create(Business, values));
  }

  public async update(
    manager: EntityManager,
    id: string,
    values: Partial<Business>,
  ): Promise<void> {
    await manager.update(Business, id, values);
  }

  /** The earlier address keeps leading here. The last business that had it owns it. */
  public async keepSlug(manager: EntityManager, business_id: string, slug: string): Promise<void> {
    await manager.upsert(BusinessSlugRedirect, { slug, business_id, created_at: new Date() }, [
      'slug',
    ]);
  }

  public async remove(manager: EntityManager, id: string): Promise<void> {
    await manager.delete(Business, id);
  }
}
