import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { BusinessParamsDto } from '../common/dto/id-params.dto';
import { type StatisticsDto, StatisticsQueryDto } from './dto/statistics.dto';
import { StatisticsService } from './statistics.service';

@Controller('businesses/:business_id/statistics')
@UseGuards(AuthGuard)
export class StatisticsController {
  constructor(private readonly statistics: StatisticsService) {}

  @Get()
  public get(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Query() query: StatisticsQueryDto,
  ): Promise<StatisticsDto> {
    return this.statistics.get(user_id, business_id, query);
  }
}
