import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import type { Paginated } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { IdParamsDto } from '../common/dto/id-params.dto';
import { AdminBusinessService } from './admin-business.service';
import { AdminGuard } from './admin.guard';
import {
  type AdminBusinessDetailsDto,
  type AdminBusinessItemDto,
  PaginationDto,
  ReviewDecisionDto,
} from './dto/admin.dto';

@Controller('admin/businesses')
@UseGuards(AuthGuard, AdminGuard)
export class AdminBusinessController {
  constructor(private readonly businesses: AdminBusinessService) {}

  @Get()
  public list(@Query() query: PaginationDto): Promise<Paginated<AdminBusinessItemDto>> {
    return this.businesses.listWaiting(query);
  }

  @Get(':id')
  public details(@Param() { id }: IdParamsDto): Promise<AdminBusinessDetailsDto> {
    return this.businesses.details(id);
  }

  @Post(':id/decision')
  @HttpCode(200)
  public decide(
    @CurrentUser() { user_id }: Auth,
    @Param() { id }: IdParamsDto,
    @Body() decision: ReviewDecisionDto,
  ): Promise<AdminBusinessDetailsDto> {
    return this.businesses.decide(user_id, id, decision);
  }
}
