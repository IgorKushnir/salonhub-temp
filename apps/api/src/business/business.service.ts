import { Injectable } from '@nestjs/common';
import {
  type BusinessQuery,
  type Location,
  LocationSchema,
  type OwnedBusinessDetails,
  type OwnedBusinessQuery,
  type Paginated,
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
  BusinessWorkingHour,
  Category,
  City,
  District,
  Employee,
  EmployeeInvite,
  Media,
  ModerationEvent,
  Procedure,
  Review,
  User,
} from '../database/entities';
import { violatedUnique } from '../database/unique-violation';
import { assertCanManage, assertIsOwner } from '../employee/permissions';
import type { SetLocationDto } from '../location/dto/location.dto';
import { NotificationService } from '../notification/notification.service';
import { BusinessAccessService } from './business-access.service';
import { applyModeration, assertReadyForReview, assertStatusTransition } from './business-rules';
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

@Injectable()
export class BusinessService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly notifications: NotificationService,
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
          // Required for employees; the owner can correct it later.
          last_name: owner.last_name ?? '-',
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
    const [business, location, hours] = await Promise.all([
      manager.findOneBy(Business, { id, deleted_at: IsNull() }),
      manager.findOneBy(BusinessLocation, { business_id: id }),
      this.week(manager, id),
    ]);
    if (!business) throw notFound('Business');
    return toBusinessDetails(business, role, location, hours);
  }

  /** Saves only the given fields. A solo master is always bookable. */
  update(user_id: string, id: string, dto: UpdateBusinessDto): Promise<Business> {
    return this.dataSource
      .transaction(async (manager) => {
        const business = await this.lockManaged(manager, user_id, id);
        // The current category stays valid after admins switch it off.
        if (dto.category_id && dto.category_id !== business.category_id) {
          await this.assertCategoryAvailable(manager, dto.category_id);
        }
        if (Object.keys(dto).length) await manager.update(Business, id, dto);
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
  remove(user_id: string, id: string, now = new Date()): Promise<'removed' | 'hidden'> {
    return this.dataSource.transaction(async (manager) => {
      assertIsOwner(await this.access.actor(user_id, id, manager));
      // The lock also blocks new rows that would refer to the business.
      await this.lock(manager, id);
      if (await this.hasHistory(manager, id)) {
        await this.endActivity(manager, id, now);
        await manager.update(Business, id, { status: 'HIDDEN', deleted_at: now });
        return 'hidden';
      }
      // Media has no foreign key to its owner; everything else is removed by cascades.
      const staff = await manager.find(Employee, { where: { business_id: id } });
      const employee_ids = staff.map((employee) => employee.id);
      await manager.delete(Media, { owner_type: 'EMPLOYEE', owner_id: In(employee_ids) });
      await manager.delete(Media, { owner_type: 'BUSINESS', owner_id: id });
      await manager.delete(Business, id);
      return 'removed';
    });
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

  submitForReview(id: string): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const business = await this.lock(manager, id);
      assertStatusTransition(business.status, 'PENDING_REVIEW');
      assertReadyForReview({
        location: await manager.existsBy(BusinessLocation, { business_id: id }),
        working_hours: await manager.existsBy(BusinessWorkingHour, { business_id: id }),
        active_procedure: await manager.existsBy(Procedure, { business_id: id, status: 'ACTIVE' }),
      });
      await manager.update(Business, id, { status: 'PENDING_REVIEW' });
    });
  }

  /** Applies an admin decision and writes it to the moderation log in one transaction. */
  moderate(id: string, admin_id: string, dto: CreateModerationEventDto): Promise<ModerationEvent> {
    return this.dataSource.transaction(async (manager) => {
      const business = await this.lock(manager, id);
      const status = applyModeration(business.status, dto.action);
      await manager.update(Business, id, { status });
      return manager.save(manager.create(ModerationEvent, { ...dto, business_id: id, admin_id }));
    });
  }

  /** Public search: published businesses by place and category, nearest first with `near`. */
  async search(query: BusinessQuery): Promise<Paginated<Business>> {
    const { city, district, category, near, page, page_size } = query;
    const found = this.dataSource
      .createQueryBuilder(Business, 'business')
      .innerJoin(BusinessLocation, 'location', 'location.business_id = business.id')
      .where('business.status = :status', { status: 'PUBLISHED' });
    if (city) {
      found.innerJoin(City, 'city', 'city.id = location.city_id AND city.slug = :city', { city });
    }
    if (district) {
      found.innerJoin(
        District,
        'district',
        'district.id = location.district_id AND district.slug = :district',
        { district },
      );
    }
    if (category) {
      found.innerJoin(
        Category,
        'category',
        'category.id = business.category_id AND category.slug = :category',
        { category },
      );
    }
    if (near) {
      const point = 'CAST(ST_SetSRID(ST_MakePoint(:lng, :lat), 4326) AS geography)';
      found
        .andWhere(`ST_DWithin(location.geo, ${point}, :radius_m)`, near)
        .addSelect(`ST_Distance(location.geo, ${point})`, 'distance')
        .orderBy('distance');
    } else {
      found.orderBy('business.created_at', 'DESC');
    }
    // The join is one-to-one, so plain limit/offset is correct here.
    const [items, total] = await found
      .addOrderBy('business.id')
      .limit(page_size)
      .offset((page - 1) * page_size)
      .getManyAndCount();
    return { items, total, page, page_size };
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
