import { Injectable } from '@nestjs/common';
import {
  canSubmitForReview,
  changesReviewedFields,
  isHiddenByAdmin,
  type Location,
  LocationSchema,
  needsNewReview,
  type ReviewRequirement,
  type OwnedBusinessDetails,
  type OwnedBusinessQuery,
  type Paginated,
  UNKNOWN_LAST_NAME,
  type WorkingBusiness,
  type WorkingHour,
  WorkingHourSchema,
} from '@salonhub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { AppointmentRepository } from '../appointment/appointment.repository';
import { CatalogRepository } from '../catalog/catalog.repository';
import { CityRepository } from '../city/city.repository';
import { conflict, notFound, unprocessable } from '../common/errors';
import { Business, ModerationEvent } from '../database/entities';
import { violatedUnique } from '../database/unique-violation';
import { EmployeeInviteRepository } from '../employee/employee-invite.repository';
import { EmployeeRepository } from '../employee/employee.repository';
import { assertCanManage, assertIsOwner } from '../employee/permissions';
import type { SetLocationDto } from '../location/dto/location.dto';
import { MediaRepository } from '../media/media.repository';
import { NotificationService } from '../notification/notification.service';
import { ProcedureRepository } from '../procedure/procedure.repository';
import { ReviewRepository } from '../review/review.repository';
import { UserRepository } from '../user/user.repository';
import { BusinessAccessService } from './business-access.service';
import { BusinessLocationRepository } from './business-location.repository';
import { applyModeration, assertReadyForReview, missingForReview } from './business-rules';
import { BusinessWorkingHourRepository } from './business-working-hour.repository';
import { BusinessRepository } from './business.repository';
import { ModerationEventRepository } from './moderation-event.repository';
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
    private readonly businessRepository: BusinessRepository,
    private readonly businessLocationRepository: BusinessLocationRepository,
    private readonly businessWorkingHourRepository: BusinessWorkingHourRepository,
    private readonly moderationEventRepository: ModerationEventRepository,
    private readonly appointmentRepository: AppointmentRepository,
    private readonly catalogRepository: CatalogRepository,
    private readonly cityRepository: CityRepository,
    private readonly employeeRepository: EmployeeRepository,
    private readonly employeeInviteRepository: EmployeeInviteRepository,
    private readonly procedureRepository: ProcedureRepository,
    private readonly reviewRepository: ReviewRepository,
    private readonly userRepository: UserRepository,
    private readonly mediaRepository: MediaRepository,
  ) {}

  /** Creates a draft together with its `OWNER` employee, bookable for a solo master. */
  public create(owner_id: string, dto: CreateBusinessDto): Promise<Business> {
    return this.dataSource
      .transaction(async (manager) => {
        const owner = await this.userRepository.findById(manager, owner_id);
        if (!owner) throw notFound('User');
        await this.assertCategoryAvailable(manager, dto.category_id);
        const { id } = await this.businessRepository.create(manager, { ...dto, owner_id });
        await this.employeeRepository.create(manager, {
          business_id: id,
          user_id: owner_id,
          role: 'OWNER',
          first_name: owner.first_name,
          last_name: owner.last_name ?? UNKNOWN_LAST_NAME,
          bookable: dto.type === 'MASTER',
        });
        return this.businessRepository.getById(manager, id);
      })
      .catch(slugTaken);
  }

  /** Businesses the user owns, in every status, newest first. */
  public async listOwned(
    owner_id: string,
    { status, page, page_size }: OwnedBusinessQuery,
  ): Promise<Paginated<Business>> {
    const [items, total] = await this.businessRepository.findOwnedPage(
      this.dataSource.manager,
      owner_id,
      { status, page, page_size },
    );
    return { items, total, page, page_size };
  }

  /** Businesses of other people where the user is an active manager or employee, by name. */
  public async listWorking(user_id: string): Promise<WorkingBusiness[]> {
    const records = await this.employeeRepository.findJobs(this.dataSource.manager, user_id);
    return records.map(({ business, role }) => toWorkingBusiness(business!, role));
  }

  /** For any staff member, in every status. */
  public async details(user_id: string, id: string): Promise<OwnedBusinessDetails> {
    const { manager } = this.dataSource;
    const { role } = await this.access.actor(user_id, id);
    const [business, location, working_hours, missing_for_review, decision] = await Promise.all([
      this.businessRepository.findById(manager, id),
      this.businessLocationRepository.findByBusiness(manager, id),
      this.businessWorkingHourRepository.findOfBusiness(manager, id),
      this.missingForReview(manager, id),
      this.moderationEventRepository.findLatest(manager, id),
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
  public update(
    user_id: string,
    id: string,
    dto: UpdateBusinessDto,
    now = new Date(),
  ): Promise<Business> {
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
          await this.businessRepository.update(manager, id, {
            ...dto,
            ...approval,
            ...(unapproved && { has_unapproved_changes: true }),
          });
        }
        if (business.published_at && dto.slug && dto.slug !== business.slug) {
          await this.businessRepository.keepSlug(manager, id, business.slug);
        }
        if (dto.type === 'MASTER') {
          await this.employeeRepository.makeOwnerBookable(manager, id);
        }
        return this.businessRepository.getById(manager, id);
      })
      .catch(slugTaken);
  }

  /**
   * Removes a business without history. Otherwise it is marked as deleted, because appointments,
   * reviews and moderation records are also the history of other people.
   */
  public remove(user_id: string, id: string, now = new Date()): Promise<'removed' | 'hidden'> {
    return this.dataSource.transaction(async (manager) => {
      assertIsOwner(await this.access.actor(user_id, id, manager));
      // The lock also blocks new rows that would refer to the business.
      await this.lock(manager, id);
      if (await this.hasHistory(manager, id)) {
        await this.endActivity(manager, id, now);
        await this.businessRepository.update(manager, id, { status: 'HIDDEN', deleted_at: now });
        return 'hidden';
      }
      // Media has no foreign key to its owner; everything else is removed by cascades.
      const employee_ids = await this.employeeRepository.findAllIds(manager, id);
      // Locked, so that no image is attached to a procedure that is about to disappear.
      const procedure_ids = await this.procedureRepository.lockAllIds(manager, id);
      await this.mediaRepository.removeByOwners(manager, 'PROCEDURE', procedure_ids);
      await this.mediaRepository.removeByOwners(manager, 'EMPLOYEE', employee_ids);
      await this.mediaRepository.removeByOwners(manager, 'BUSINESS', [id]);
      await this.businessRepository.remove(manager, id);
      return 'removed';
    });
  }

  /** Creates the location or replaces it as a whole. */
  public setLocation(user_id: string, id: string, dto: SetLocationDto): Promise<Location> {
    return this.dataSource.transaction(async (manager) => {
      await this.lockManaged(manager, user_id, id);
      const current = await this.businessLocationRepository.findByBusiness(manager, id);
      const city = await this.cityRepository.findById(manager, dto.city_id);
      // The current city stays valid after admins switch it off.
      if (!city || (!city.is_active && current?.city_id !== city.id)) {
        throw unprocessable('CITY_NOT_AVAILABLE', 'The city is not available');
      }
      const { district_id, city_id } = dto;
      if (
        district_id &&
        !(await this.cityRepository.existsDistrict(manager, city_id, district_id))
      ) {
        throw unprocessable('DISTRICT_NOT_IN_CITY', 'The district belongs to another city');
      }
      return LocationSchema.parse(await this.businessLocationRepository.save(manager, id, dto));
    });
  }

  /** Replaces the whole week. */
  public setWorkingHours(
    user_id: string,
    id: string,
    dto: SetWorkingHoursDto,
  ): Promise<WorkingHour[]> {
    return this.dataSource.transaction(async (manager) => {
      // The lock keeps two simultaneous weeks from mixing.
      await this.lockManaged(manager, user_id, id);
      await this.businessWorkingHourRepository.replace(manager, id, dto.days);
      return WorkingHourSchema.array().parse(
        await this.businessWorkingHourRepository.findOfBusiness(manager, id),
      );
    });
  }

  /** The owner sends a complete business for approval, for the first time or after a rejection. */
  public async submitForReview(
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
      assertReadyForReview(await this.missingForReview(manager, id));
      await this.businessRepository.update(manager, id, waiting(now));
    });
    return this.details(user_id, id);
  }

  /** The owner takes a public business out of view. Its data and booked visits do not change. */
  public async hide(user_id: string, id: string): Promise<OwnedBusinessDetails> {
    await this.dataSource.transaction(async (manager) => {
      const business = await this.lockOwned(manager, user_id, id);
      if (business.status !== 'PUBLISHED') {
        throw conflict('ILLEGAL_STATUS_TRANSITION', `Cannot hide a ${business.status} business`);
      }
      await this.businessRepository.update(manager, id, { status: 'HIDDEN' });
    });
    return this.details(user_id, id);
  }

  /**
   * The owner shows a business again. It is public at once, unless its approved texts were changed
   * while it was hidden: then it waits for an admin first.
   */
  public async show(user_id: string, id: string, now = new Date()): Promise<OwnedBusinessDetails> {
    await this.dataSource.transaction(async (manager) => {
      const business = await this.lockOwned(manager, user_id, id);
      if (business.status !== 'HIDDEN') {
        throw conflict('ILLEGAL_STATUS_TRANSITION', `Cannot show a ${business.status} business`);
      }
      if (await this.hiddenByAdmin(manager, business)) {
        throw conflict('HIDDEN_BY_ADMIN', 'An admin has hidden the business');
      }
      assertReadyForReview(await this.missingForReview(manager, id));
      const { has_unapproved_changes } = business;
      await this.businessRepository.update(
        manager,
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
  public moderate(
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
      if (action === 'APPROVE') assertReadyForReview(await this.missingForReview(manager, id));
      // The owner decides when a business that the owner has hidden comes back.
      if (action === 'UNHIDE' && !(await this.hiddenByAdmin(manager, business))) {
        throw conflict('ILLEGAL_STATUS_TRANSITION', 'The business was hidden by its owner');
      }
      await this.businessRepository.update(manager, id, {
        status,
        ...(status === 'PUBLISHED' && {
          has_unapproved_changes: false,
          published_at: business.published_at ?? now,
        }),
      });
      return this.moderationEventRepository.create(manager, {
        action,
        reason,
        business_id: id,
        admin_id,
      });
    });
  }

  /** Locks a business until the end of the transaction; a deleted one is not found. */
  private async lock(manager: EntityManager, id: string): Promise<Business> {
    const business = await this.businessRepository.lockById(manager, id, 'pessimistic_write');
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
    const latest = await this.moderationEventRepository.findLatest(manager, id);
    return isHiddenByAdmin(status, latest?.action);
  }

  private async missingForReview(manager: EntityManager, id: string): Promise<ReviewRequirement[]> {
    return missingForReview(await this.businessRepository.findReviewParts(manager, id));
  }

  private async assertCategoryAvailable(manager: EntityManager, id: string): Promise<void> {
    if (!(await this.catalogRepository.existsActiveCategory(manager, id))) {
      throw unprocessable('CATEGORY_NOT_AVAILABLE', 'The category is not available');
    }
  }

  private async hasHistory(manager: EntityManager, business_id: string): Promise<boolean> {
    return (
      (await this.appointmentRepository.existsFor(manager, { business_id })) ||
      (await this.reviewRepository.existsFor(manager, { business_id })) ||
      (await this.moderationEventRepository.existsFor(manager, { business_id }))
    );
  }

  /** Cancels the visits that have not started, with their reminders, and pending invites. */
  private async endActivity(manager: EntityManager, business_id: string, now: Date) {
    const upcoming = await this.appointmentRepository.lockUpcomingOfBusiness(
      manager,
      business_id,
      now,
    );
    for (const { id } of upcoming) {
      await this.appointmentRepository.update(manager, id, { status: 'CANCELLED' });
      await this.notifications.onCancelled(manager, id, now);
    }
    const employee_ids = await this.employeeRepository.findAllIds(manager, business_id);
    await this.employeeInviteRepository.revokePending(manager, employee_ids);
  }
}
