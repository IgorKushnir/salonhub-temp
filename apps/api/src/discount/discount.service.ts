import { Injectable } from '@nestjs/common';
import type { Discount } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { Discount as DiscountRow } from '../database/entities';
import { assertCanManage } from '../employee/permissions';
import { DiscountRepository } from './discount.repository';
import type { SaveDiscountsDto } from './dto/discount.dto';

const view = ({ id, name, type, size, currency, position }: DiscountRow): Discount => ({
  id,
  name,
  type,
  size,
  currency,
  position,
});

@Injectable()
export class DiscountService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly discountRepository: DiscountRepository,
  ) {}

  /** The ready discounts of the business, in the order of the list. */
  public async list(user_id: string, business_id: string): Promise<Discount[]> {
    const actor = await this.access.actor(user_id, business_id);
    assertCanManage(actor);
    const rows = await this.discountRepository.findOfBusiness(this.dataSource.manager, business_id);
    return rows.map(view);
  }

  /**
   * Replaces the whole list. The business lock taken by `enter` serializes saves, so a second save
   * waits for the first one and never mixes two lists.
   */
  public save(user_id: string, business_id: string, dto: SaveDiscountsDto): Promise<Discount[]> {
    return this.dataSource.transaction(async (manager) => {
      const { actor, business } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const discounts = dto.discounts.map((item, position) => ({
        ...item,
        position,
        // A fixed amount is in the currency of the business; a percent has none.
        currency: item.type === 'FIXED_AMOUNT' ? business.currency : null,
      }));
      const rows = await this.discountRepository.replace(manager, business_id, discounts);
      return rows.map(view);
    });
  }
}
