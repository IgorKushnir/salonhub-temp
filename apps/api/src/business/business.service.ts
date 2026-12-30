import { Injectable } from '@nestjs/common';
import {
  canSubmitForReview,
  changesReviewedFields,
  isHiddenByAdmin,
  type Location,
  LocationSchema,
  needsNewReview,
  type OwnedBusinessDetails,
  type OwnedBusinessQuery,
  type Paginated,
  UNKNOWN_LAST_NAME,
  type WorkingBusiness,
  type WorkingHour,
  WorkingHourSchema,
} from '@salonhub/shared';
import { DataSource, type EntityManager, In, IsNull, MoreThan, Not } from 'typeorm';
import { conflict, notFound, unprocessable } from '../common/errors';
import {
  Appointment,
  Business,
  BusinessLocation,
  BusinessSlugRedirect,
  BusinessWorkingHour,
  Category,
  City,
  District,
  Employee,
  EmployeeInvite,
  ModerationEvent,
  Procedure,
  Review,
  User,
} from '../database/entities';
import { violatedUnique } from '../database/unique-violation';
import { assertCanManage, assertIsOwner } from '../employee/permissions';
import type { SetLocationDto } from '../location/dto/location.dto';
import { MediaService } from '../media/media.service';
import { NotificationService } from '../notification/notification.service';
import { BusinessAccessService } from './business-access.service';
import { applyModeration, assertReadyForReview } from './business-rules';
import { findMissingForReview } from './review-readiness';
import { toBusinessDetails, toWorkingBusiness } from './business-view';
import type {
  CreateBusinessDto,
  CreateModerationEventDto,
  SetWorkingHoursDto,
  UpdateBusinessDto,
} from './dto/business.dto';

/** The database decides who gets a slug, also when two requests arrive together. */
function slugTaken(error: unknown): never {
  if (violatedUnique(error) === 'uq_businesses_slug') {
    throw conflict('SLUG_TAKEN', 'The web address is taken');
  }
  throw error;
}

const waiting = (now: Date) => ({ status: 'PENDING_REVIEW' as const, submitted_at: now });

@Injectable()
export class BusinessService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly notifications: NotificationService,
    private readonly media: MediaService,
  ) {}

  /** Creates a draft together with its `OWNER` employee, bookable for a solo master. */
  create(owner_id: string, dto: CreateBusinessDto): Promise<Business> {
    return this.dataSource
      .transaction(async (manager) => {
        const owner = await manager.findOneBy(User, { id: owner_id });
        if (!owner) throw notFound('User');
        await this.assertCategoryAvailable(manager, dto.category_id);
        const { id } = await manager.save(manager.create(Business, { ...dto, owner_id }));
        await manager.insert(Employee, {
          business_id: id,
          user_id: owner_id,
          role: 'OWNER',
          first_name: owner.first_name,
          last_name: owner.last_name ?? UNKNOWN_LAST_NAME,
          bookable: dto.type === 'MASTER',
        });
        return manager.findOneByOrFail(Business, { id });
      })
      .catch(slugTaken);
  }

  /** Businesses the user owns, in every status, newest first. */
  async listOwned(
    owner_id: string,
    { status, page, page_size }: OwnedBusinessQuery,
  ): Promise<Paginated<Business>> {
    const [items, total] = await this.dataSource.manager.findAndCount(Business, {
      where: { owner_id, deleted_at: IsNull(), ...(status && { status }) },
      order: { created_at: 'DESC', id: 'ASC' },
      take: page_size,
      skip: (page - 1) * page_size,
    });
    return { items, total, page, page_size };
  }

  /** Businesses of other people where the user is an active manager or employee, by name. */
  async listWorking(user_id: string): Promise<WorkingBusiness[]> {
    const records = await this.dataSource.manager.find(Employee, {
      where: {
        user_id,
        is_active: true,
        role: Not('OWNER'),
        business: { deleted_at: IsNull() },
      },
      relations: { business: true },
      order: { business: { name: 'ASC', id: 'ASC' } },
    });
    return records.map(({ business, role }) => toWorkingBusiness(business!, role));
  }

  /** For any staff member, in every status. */
  async details(user_id: string, id: string): Promise<OwnedBusinessDetails> {
    const { manager } = this.dataSource;
    const { role } = await this.access.actor(user_id, id);
    const [business, location, working_hours, missing_for_review, decision] = await Promise.all([
      manager.findOneBy(Business, { id, deleted_at: IsNull() }),
      manager.findOneBy(BusinessLocation, { business_id: id }),
      this.week(manager, id),
      findMissingForReview(manager, id),
      this.latestDecision(manager, id),
    ]);
    if (!business) throw notFound('Business');
    return toBusinessDetails(business, {
      my_role: role,
      location,
      working_hours,
      missing_for_review,
      decision,
    });
  }

  /**
   * Saves only the given fields. A solo master is always bookable. A public business whose approved
   * texts change stops being public in the same statement, so nobody sees them before an admin.
   * A hidden one stays hidden, and the change is remembered until an admin has seen it.
   */
  update(user_id: string, id: string, dto: UpdateBusinessDto, now = new Date()): Promise<Business> {
    return this.dataSource
      .transaction(async (manager) => {
        const business = await this.lockManaged(manager, user_id, id);
        // The current category stays valid after admins switch it off.
        if (dto.category_id && dto.category_id !== business.category_id) {
          await this.assertCategoryAvailable(manager, dto.category_id);
        }
        const approval = needsNewReview(business, dto) ? waiting(now) : {};
        const unapproved = business.status === 'HIDDEN' && changesReviewedFields(business, dto);
        if (Object.keys(dto).length) {
          await manager.update(Business, id, {
            ...dto,
            ...approval,
            ...(unapproved && { has_unapproved_changes: true }),
          });
        }
        if (business.published_at && dto.slug && dto.slug !== business.slug) {
          await this.keepSlug(manager, id, business.slug);
        }
        if (dto.type === 'MASTER') {
          await manager.update(Employee, { business_id: id, role: 'OWNER' }, { bookable: true });
        }
        return manager.findOneByOrFail(Business, { id });
      })
      .catch(slugTaken);
  }

  /**
   * Removes a business without history. Otherwise it is marked as deleted, because appointments,
   * reviews and moderation records are also the history of other people.
   */
  async remove(user_id: string, id: string, now = new Date()): Promise<'removed' | 'hidden'> {
    const files: string[] = [];
    const result = await this.dataSource.transaction(async (manager) => {
      assertIsOwner(await this.access.actor(user_id, id, manager));
      // The lock also blocks new rows that would refer to the business.
      await this.lock(manager, id);
      if (await this.hasHistory(manager, id)) {
        await this.endActivity(manager, id, now);
        await manager.update(Business, id, { status: 'HIDDEN', deleted_at: now });
        return 'hidden' as const;
      }
      // Media has no foreign key to its owner; everything else is removed by cascades.
      const staff = await manager.find(Employee, { where: { business_id: id } });
      const employee_ids = staff.map((employee) => employee.id);
      // Locked, so that no image is attached to a procedure that is about to disappear.
      const procedures = await manager.find(Procedure, {
        select: { id: true },
        where: { business_id: id },
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      const procedure_ids = procedures.map((procedure) => procedure.id);
      files.push(
        ...(await this.media.detachAll(manager, 'PROCEDURE', procedure_ids)),
        ...(await this.media.detachAll(manager, 'EMPLOYEE', employee_ids)),
        ...(await this.media.detachAll(manager, 'BUSINESS', [id])),
      );
      await manager.delete(Business, id);
      return 'removed' as const;
    });
    await this.media.removeFiles(files);
    return result;
  }

  /** Creates the location or replaces it as a whole. */
  setLocation(user_id: string, id: string, dto: SetLocationDto): Promise<Location> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockManaged(manager, user_id, id);
      const current = await manager.findOneBy(BusinessLocation, { business_id: id });
      const city = await manager.findOneBy(City, { id: dto.city_id });
      // The current city stays valid after admins switch it off.
      if (!city || (!city.is_active && current?.city_id !== city.id)) {
        throw unprocessable('CITY_NOT_AVAILABLE', 'The city is not available');
      }
      const { district_id, city_id } = dto;
      if (district_id && !(await manager.existsBy(District, { id: district_id, city_id }))) {
        throw unprocessable('DISTRICT_NOT_IN_CITY', 'The district belongs to another city');
      }
      await manager.upsert(BusinessLocation, { ...dto, business_id: id }, ['business_id']);
      return LocationSchema.parse(
        await manager.findOneByOrFail(BusinessLocation, { business_id: id }),
      );
    });
  }

  /** Replaces the whole week. */
  setWorkingHours(user_id: string, id: string, dto: SetWorkingHoursDto): Promise<WorkingHour[]> {
    return this.dataSource.transaction(async (manager) => {
      // The lock keeps two simultaneous weeks from mixing.
      await this.lockManaged(manager, user_id, id);
      await manager.delete(BusinessWorkingHour, { business_id: id });
      if (dto.days.length) {
        await manager.insert(
          BusinessWorkingHour,
          dto.days.map((day) => ({ ...day, business_id: id })),
        );
      }
      return WorkingHourSchema.array().parse(await this.week(manager, id));
    });
  }

  /** The owner sends a complete business for approval, for the first time or after a rejection. */
  async submitForReview(
    user_id: string,
    id: string,
    now = new Date(),
  ): Promise<OwnedBusinessDetails> {
    await this.dataSource.transaction(async (manager) => {
      const business = await this.lockOwned(manager, user_id, id);
      if (!canSubmitForReview(business.status)) {
        throw conflict(
          'ILLEGAL_STATUS_TRANSITION',
          `Cannot send a business that is ${business.status}`,
        );
      }
      assertReadyForReview(await findMissingForReview(manager, id));
      await manager.update(Business, id, waiting(now));
    });
    return this.details(user_id, id);
  }

  /** The owner takes a public business out of view. Its data and booked visits do not change. */
  async hide(user_id: string, id: string): Promise<OwnedBusinessDetails> {
    await this.dataSource.transaction(async (manager) => {
      const business = await this.lockOwned(manager, user_id, id);
      if (business.status !== 'PUBLISHED') {
        throw conflict('ILLEGAL_STATUS_TRANSITION', `Cannot hide a ${business.status} business`);
      }
      await manager.update(Business, id, { status: 'HIDDEN' });
    });
    return this.details(user_id, id);
  }

  /**
   * The owner shows a business again. It is public at once, unless its approved texts were changed
   * while it was hidden: then it waits for an admin first.
   */
  async show(user_id: string, id: string, now = new Date()): Promise<OwnedBusinessDetails> {
    await this.dataSource.transaction(async (manager) => {
      const business = await this.lockOwned(manager, user_id, id);
      if (business.status !== 'HIDDEN') {
        throw conflict('ILLEGAL_STATUS_TRANSITION', `Cannot show a ${business.status} business`);
      }
      if (await this.hiddenByAdmin(manager, business)) {
        throw conflict('HIDDEN_BY_ADMIN', 'An admin has hidden the business');
      }
      assertReadyForReview(await findMissingForReview(manager, id));
      const { has_unapproved_changes } = business;
      await manager.update(
        Business,
        id,
        has_unapproved_changes ? waiting(now) : { status: 'PUBLISHED' },
      );
    });
    return this.details(user_id, id);
  }

  /**
   * Applies an admin decision and writes it to the moderation log in one transaction. `seen` is the
   * `updated_at` the admin has read: a newer version is refused, so nobody approves an unread text.
   */
  moderate(
    id: string,
    admin_id: string,
    { action, reason }: CreateModerationEventDto,
    seen?: string,
    now = new Date(),
  ): Promise<ModerationEvent> {
    return this.dataSource.transaction(async (manager) => {
      const business = await this.lock(manager, id);
      const status = applyModeration(business.status, action);
      if (seen && Date.parse(seen) !== business.updated_at.getTime()) {
        throw conflict('BUSINESS_CHANGED', 'The business was changed. Read it again');
      }
      if (action === 'APPROVE') assertReadyForReview(await findMissingForReview(manager, id));
      // The owner decides when a business that the owner has hidden comes back.
      if (action === 'UNHIDE' && !(await this.hiddenByAdmin(manager, business))) {
        throw conflict('ILLEGAL_STATUS_TRANSITION', 'The business was hidden by its owner');
      }
      await manager.update(Business, id, {
        status,
        ...(status === 'PUBLISHED' && {
          has_unapproved_changes: false,
          published_at: business.published_at ?? now,
        }),
      });
      return manager.save(
        manager.create(ModerationEvent, { action, reason, business_id: id, admin_id }),
      );
    });
  }

  /** Locks a business until the end of the transaction; a deleted one is not found. */
  private async lock(manager: EntityManager, id: string): Promise<Business> {
    const business = await manager.findOne(Business, {
      where: { id, deleted_at: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
    if (!business) throw notFound('Business');
    return business;
  }

  /** The same for an owner or a manager; anyone else is refused. */
  private async lockManaged(
    manager: EntityManager,
    user_id: string,
    id: string,
  ): Promise<Business> {
    assertCanManage(await this.access.actor(user_id, id, manager));
    return this.lock(manager, id);
  }

  /** The same for the owner only. */
  private async lockOwned(manager: EntityManager, user_id: string, id: string): Promise<Business> {
    assertIsOwner(await this.access.actor(user_id, id, manager));
    return this.lock(manager, id);
  }

  /** The log cannot be changed, so its last entry tells who has hidden the business. */
  private async hiddenByAdmin(manager: EntityManager, { id, status }: Business): Promise<boolean> {
    const latest = await this.latestDecision(manager, id);
    return isHiddenByAdmin(status, latest?.action);
  }

  private latestDecision(manager: EntityManager, business_id: string) {
    return manager.findOne(ModerationEvent, {
      where: { business_id },
      order: { created_at: 'DESC', id: 'ASC' },
    });
  }

  /** The earlier address keeps leading here. The last business that had it owns it. */
  private async keepSlug(manager: EntityManager, business_id: string, slug: string) {
    await manager.upsert(BusinessSlugRedirect, { slug, business_id, created_at: new Date() }, [
      'slug',
    ]);
  }

  private week(manager: EntityManager, business_id: string): Promise<BusinessWorkingHour[]> {
    return manager.find(BusinessWorkingHour, {
      where: { business_id },
      order: { weekday: 'ASC' },
    });
  }

  private async assertCategoryAvailable(manager: EntityManager, id: string): Promise<void> {
    if (!(await manager.existsBy(Category, { id, is_active: true }))) {
      throw unprocessable('CATEGORY_NOT_AVAILABLE', 'The category is not available');
    }
  }

  private async hasHistory(manager: EntityManager, business_id: string): Promise<boolean> {
    return (
      (await manager.existsBy(Appointment, { business_id })) ||
      (await manager.existsBy(Review, { business_id })) ||
      (await manager.existsBy(ModerationEvent, { business_id }))
    );
  }

  /** Cancels the visits that have not started, with their reminders, and pending invites. */
  private async endActivity(manager: EntityManager, business_id: string, now: Date) {
    const upcoming = await manager.find(Appointment, {
      where: { business_id, status: 'SCHEDULED', starts_at: MoreThan(now) },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    for (const { id } of upcoming) {
      await manager.update(Appointment, id, { status: 'CANCELLED' });
      await this.notifications.onCancelled(manager, id, now);
    }
    const staff = await manager.find(Employee, { where: { business_id } });
    await manager.update(
      EmployeeInvite,
      { employee_id: In(staff.map((employee) => employee.id)), status: 'PENDING' },
      { status: 'REVOKED' },
    );
  }
}
