import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Discount } from '../database/entities';

@Injectable()
export class DiscountRepository {
  public findOfBusiness(manager: EntityManager, business_id: string): Promise<Discount[]> {
    return manager.find(Discount, { where: { business_id }, order: { position: 'ASC' } });
  }

  /** Replaces the whole list. Needs the lock of the business. */
  public async replace(
    manager: EntityManager,
    business_id: string,
    discounts: Partial<Discount>[],
  ): Promise<Discount[]> {
    await manager.delete(Discount, { business_id });
    return manager.save(
      discounts.map((discount) => manager.create(Discount, { ...discount, business_id })),
    );
  }
}
