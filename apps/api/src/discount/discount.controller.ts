import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import type { Discount } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { BusinessParamsDto } from '../common/dto/id-params.dto';
import { SaveDiscountsDto } from './dto/discount.dto';
import { DiscountService } from './discount.service';

@Controller('businesses/:business_id/discounts')
@UseGuards(AuthGuard)
export class DiscountController {
  constructor(private readonly discounts: DiscountService) {}

  @Get()
  public list(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
  ): Promise<Discount[]> {
    return this.discounts.list(user_id, business_id);
  }

  @Put()
  public save(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Body() dto: SaveDiscountsDto,
  ): Promise<Discount[]> {
    return this.discounts.save(user_id, business_id, dto);
  }
}
