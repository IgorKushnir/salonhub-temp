import { Injectable } from '@nestjs/common';
import { type EntityManager, In } from 'typeorm';
import { BusinessLocation } from '../database/entities';

const node = { id: true, name: true } as const;

/** A business has at most one location. */
@Injectable()
export class BusinessLocationRepository {
  public findByBusiness(
    manager: EntityManager,
    business_id: string,
  ): Promise<BusinessLocation | null> {
    return manager.findOneBy(BusinessLocation, { business_id });
  }

  /** With the city and the district. */
  public findWithPlace(
    manager: EntityManager,
    business_id: string,
  ): Promise<BusinessLocation | null> {
    return manager.findOne(BusinessLocation, {
      where: { business_id },
      relations: { city: true, district: true },
    });
  }

  /** Only the columns that admins may see. */
  public findForAdmin(
    manager: EntityManager,
    business_id: string,
  ): Promise<BusinessLocation | null> {
    return manager.findOne(BusinessLocation, {
      where: { business_id },
      relations: { city: true, district: true },
      select: {
        id: true,
        address: true,
        directions_note: true,
        geo: true,
        city: node,
        district: node,
      },
    });
  }

  /** With the cities. */
  public findByBusinesses(
    manager: EntityManager,
    business_ids: string[],
  ): Promise<BusinessLocation[]> {
    return manager.find(BusinessLocation, {
      where: { business_id: In(business_ids) },
      relations: { city: true },
    });
  }

  /** Creates the location or replaces it as a whole. */
  public async save(
    manager: EntityManager,
    business_id: string,
    values: Partial<BusinessLocation>,
  ): Promise<BusinessLocation> {
    await manager.upsert(BusinessLocation, { ...values, business_id }, ['business_id']);
    return manager.findOneByOrFail(BusinessLocation, { business_id });
  }
}
