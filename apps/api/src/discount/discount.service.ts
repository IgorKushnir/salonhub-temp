import { Injectable } from '@nestjs/common';
import type { Discount } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { BusinessAccessService } from '../business/business-access.service';
import { Discount as DiscountRow } from '../database/entities';
import { assertCanManage } from '../employee/permissions';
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
  ) {}

  /** The ready discounts of the business, in the order of the list. */
  async list(user_id: string, business_id: string): Promise<Discount[]> {
    const actor = await this.access.actor(user_id, business_id);
    assertCanManage(actor);
    const rows = await this.dataSource.manager.find(DiscountRow, {
      where: { business_id },
      order: { position: 'ASC' },
    });
    return rows.map(view);
  }

  /**
   * Replaces the whole list. The business lock taken by `enter` serializes saves, so a second save
   * waits for the first one and never mixes two lists.
   */
  save(user_id: string, business_id: string, dto: SaveDiscountsDto): Promise<Discount[]> {
    return this.dataSource.transaction(async (manager) => {
      const { actor, business } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      await manager.delete(DiscountRow, { business_id });
      const rows = dto.discounts.map((item, position) =>
        manager.create(DiscountRow, {
          ...item,
          business_id,
          position,
          // A fixed amount is in the currency of the business; a percent has none.
          currency: item.type === 'FIXED_AMOUNT' ? business.currency : null,
        }),
      );
      await manager.save(rows);
      return rows.map(view);
    });
  }
}
