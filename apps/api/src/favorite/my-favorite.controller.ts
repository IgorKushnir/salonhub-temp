import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { BusinessCard, Paginated } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { PublicBusinessService } from '../business/public-business.service';
import { FavoriteQueryDto } from './dto/favorite.dto';
import { FavoriteService } from './favorite.service';

/** There is deliberately no way to ask for the favorites of another person. */
@Controller('me/favorites')
@UseGuards(AuthGuard)
export class MyFavoriteController {
  constructor(
    private readonly favorites: FavoriteService,
    private readonly businesses: PublicBusinessService,
  ) {}

  /** The saved businesses as cards, the last saved first. */
  @Get()
  public async list(
    @CurrentUser() { user_id }: Auth,
    @Query() query: FavoriteQueryDto,
  ): Promise<Paginated<BusinessCard>> {
    const { items, ...page } = await this.favorites.list(user_id, query);
    const ids = items.map((favorite) => favorite.business_id);
    const cards = await this.businesses.search(
      { page: 1, page_size: page.page_size, sort: 'popular' },
      ids,
    );
    return {
      ...page,
      items: ids.flatMap((id) => cards.items.find((card) => card.id === id) ?? []),
    };
  }
}
