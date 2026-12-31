import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import type { Paginated } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { IdParamsDto } from '../common/dto/id-params.dto';
import { AdminSuggestionService } from './admin-suggestion.service';
import { AdminGuard } from './admin.guard';
import { type AdminSuggestionDto, PaginationDto, SuggestionDecisionDto } from './dto/admin.dto';

@Controller('admin/catalog-suggestions')
@UseGuards(AuthGuard, AdminGuard)
export class AdminSuggestionController {
  constructor(private readonly suggestions: AdminSuggestionService) {}

  @Get()
  public list(@Query() query: PaginationDto): Promise<Paginated<AdminSuggestionDto>> {
    return this.suggestions.listPending(query);
  }

  @Post(':id/decision')
  @HttpCode(204)
  public decide(
    @CurrentUser() { user_id }: Auth,
    @Param() { id }: IdParamsDto,
    @Body() decision: SuggestionDecisionDto,
  ): Promise<void> {
    return this.suggestions.decide(user_id, id, decision);
  }
}
