import { Controller, Delete, Get, HttpCode, Param, Put, UseGuards } from '@nestjs/common';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { BusinessParamsDto } from '../common/dto/id-params.dto';
import type { FavoriteStateDto } from './dto/favorite.dto';
import { FavoriteService } from './favorite.service';

/** The user's own favorites only. */
@Controller('favorites/:business_id')
@UseGuards(AuthGuard)
export class FavoriteController {
  constructor(private readonly favorites: FavoriteService) {}

  @Get()
  public async state(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
  ): Promise<FavoriteStateDto> {
    return { is_favorite: await this.favorites.has(user_id, business_id) };
  }

  @Put()
  @HttpCode(204)
  public add(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
  ): Promise<void> {
    return this.favorites.add(user_id, business_id);
  }

  @Delete()
  @HttpCode(204)
  public remove(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
  ): Promise<void> {
    return this.favorites.remove(user_id, business_id);
  }
}
