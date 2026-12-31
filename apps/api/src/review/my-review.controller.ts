import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { MyReview, Paginated } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { MyReviewQueryDto } from './dto/review.dto';
import { ReviewService } from './review.service';

/** There is deliberately no way to ask for the reviews that another person wrote. */
@Controller('me/reviews')
@UseGuards(AuthGuard)
export class MyReviewController {
  constructor(private readonly reviews: ReviewService) {}

  @Get()
  public list(
    @CurrentUser() { user_id }: Auth,
    @Query() query: MyReviewQueryDto,
  ): Promise<Paginated<MyReview>> {
    return this.reviews.listOwn(user_id, query);
  }
}
