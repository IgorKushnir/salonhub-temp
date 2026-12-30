import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { BusinessWorkingHour } from '../database/entities';

@Injectable()
export class BusinessWorkingHourRepository {
  public findOfBusiness(
    manager: EntityManager,
    business_id: string,
  ): Promise<BusinessWorkingHour[]> {
    return manager.find(BusinessWorkingHour, {
      where: { business_id },
      order: { weekday: 'ASC' },
    });
  }

  /** Replaces the whole week. Needs the lock of the business. */
  public async replace(
    manager: EntityManager,
    business_id: string,
    days: Partial<BusinessWorkingHour>[],
  ): Promise<void> {
    await manager.delete(BusinessWorkingHour, { business_id });
    if (days.length) {
      await manager.insert(
        BusinessWorkingHour,
        days.map((day) => ({ ...day, business_id })),
      );
    }
  }
}
