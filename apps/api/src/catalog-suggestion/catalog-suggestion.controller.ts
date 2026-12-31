import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { BusinessParamsDto } from '../common/dto/id-params.dto';
import { CatalogSuggestionService } from './catalog-suggestion.service';
import {
  type CatalogSuggestionDto,
  CreateCatalogSuggestionDto,
} from './dto/catalog-suggestion.dto';

@Controller('businesses/:business_id/catalog-suggestions')
@UseGuards(AuthGuard)
export class CatalogSuggestionController {
  constructor(private readonly suggestions: CatalogSuggestionService) {}

  @Get()
  public list(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
  ): Promise<CatalogSuggestionDto[]> {
    return this.suggestions.list(user_id, business_id);
  }

  @Post()
  public create(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Body() dto: CreateCatalogSuggestionDto,
  ): Promise<CatalogSuggestionDto> {
    return this.suggestions.create(user_id, business_id, dto);
  }
}
