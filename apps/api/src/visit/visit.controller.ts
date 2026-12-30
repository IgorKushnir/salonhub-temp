import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { Paginated } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { type ClientVisitDto, VisitQueryDto } from './dto/visit.dto';
import { VisitService } from './visit.service';

/** There is deliberately no way to ask for the visits of another person. */
@Controller('me/visits')
@UseGuards(AuthGuard)
export class VisitController {
  constructor(private readonly visits: VisitService) {}

  @Get()
  public list(
    @CurrentUser() { user_id }: Auth,
    @Query() query: VisitQueryDto,
  ): Promise<Paginated<ClientVisitDto>> {
    return this.visits.list(user_id, query);
  }
}
