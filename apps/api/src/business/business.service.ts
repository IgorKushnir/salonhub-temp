import { Injectable } from '@nestjs/common';
import type { BusinessQuery, Paginated } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { notFound } from '../common/errors';
import {
  Business,
  BusinessLocation,
  BusinessWorkingHour,
  Category,
  City,
  District,
  Employee,
  ModerationEvent,
  Procedure,
  User,
} from '../database/entities';
import { applyModeration, assertReadyForReview, assertStatusTransition } from './business-rules';
import type { CreateBusinessDto, CreateModerationEventDto } from './dto/business.dto';

@Injectable()
export class BusinessService {
  constructor(private readonly dataSource: DataSource) {}

  /** Creates a draft together with its `OWNER` employee, bookable for a solo master. */
  create(owner_id: string, dto: CreateBusinessDto): Promise<Business> {
    return this.dataSource.transaction(async (manager) => {
      const owner = await manager.findOneBy(User, { id: owner_id });
      if (!owner) throw notFound('User');
      const { id } = await manager.save(manager.create(Business, { ...dto, owner_id }));
      const [first_name = owner.name, ...rest] = owner.name.split(/\s+/);
      await manager.insert(Employee, {
        business_id: id,
        user_id: owner_id,
        role: 'OWNER',
        first_name,
        // Both names are required; the owner can correct them later.
        last_name: rest.join(' ') || '-',
        bookable: dto.type === 'MASTER',
      });
      return manager.findOneByOrFail(Business, { id });
    });
  }

  submitForReview(id: string): Promise<void> {
    return this.dataSource.transaction(async (manager) => {
      const business = await manager.findOne(Business, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!business) throw notFound('Business');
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
      const business = await manager.findOne(Business, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!business) throw notFound('Business');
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
}
