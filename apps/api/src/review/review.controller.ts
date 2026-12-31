import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { BusinessReviewPage } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { RateLimitGuard } from '../auth/rate-limit.guard';
import type { Auth } from '../auth/types/auth.types';
import { BusinessItemParamsDto, BusinessParamsDto } from '../common/dto/id-params.dto';
import {
  BusinessReviewQueryDto,
  CreateReviewDto,
  ReplyToReviewDto,
  type ReviewDto,
} from './dto/review.dto';
import { ReviewService } from './review.service';

/** A client reviews their own visit. */
@Controller('reviews')
@UseGuards(RateLimitGuard, AuthGuard)
export class ReviewController {
  constructor(private readonly reviews: ReviewService) {}

  @Post()
  public create(
    @CurrentUser() { user_id }: Auth,
    @Body() dto: CreateReviewDto,
  ): Promise<ReviewDto> {
    return this.reviews.create(user_id, dto);
  }
}

/** The reviews of a business, for its owner and managers. */
@Controller('businesses/:business_id/reviews')
@UseGuards(AuthGuard)
export class BusinessReviewController {
  constructor(private readonly reviews: ReviewService) {}

  @Get()
  public list(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Query() query: BusinessReviewQueryDto,
  ): Promise<BusinessReviewPage> {
    return this.reviews.listForBusiness(user_id, business_id, query);
  }

  @Put(':id/reply')
  @HttpCode(204)
  public reply(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
    @Body() dto: ReplyToReviewDto,
  ): Promise<void> {
    return this.reviews.reply(user_id, business_id, id, dto);
  }

  @Delete(':id/reply')
  @HttpCode(204)
  public deleteReply(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<void> {
    return this.reviews.deleteReply(user_id, business_id, id);
  }
}
