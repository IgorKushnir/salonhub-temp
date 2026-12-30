import { Controller, Get, Param, Query } from '@nestjs/common';
import type { Paginated } from '@salonhub/shared';
import { SlugParamsDto } from '../common/dto/id-params.dto';
import { type PublicReviewDto, ReviewQueryDto } from '../review/dto/review.dto';
import { ReviewService } from '../review/review.service';
import {
  type BusinessCardDto,
  BusinessQueryDto,
  type PublicBusinessDetailsDto,
} from './dto/business.dto';
import { PublicBusinessService } from './public-business.service';

/**
 * The public marketplace, without an account. There is no limit per address: the web server sends
 * the requests of all visitors.
 */
@Controller('businesses')
export class PublicBusinessController {
  constructor(
    private readonly businesses: PublicBusinessService,
    private readonly reviews: ReviewService,
  ) {}

  @Get()
  public search(@Query() query: BusinessQueryDto): Promise<Paginated<BusinessCardDto>> {
    return this.businesses.search(query);
  }

  @Get('by-slug/:slug')
  public details(@Param() { slug }: SlugParamsDto): Promise<PublicBusinessDetailsDto> {
    return this.businesses.details(slug);
  }

  @Get('by-slug/:slug/reviews')
  public async listReviews(
    @Param() { slug }: SlugParamsDto,
    @Query() query: ReviewQueryDto,
  ): Promise<Paginated<PublicReviewDto>> {
    return this.reviews.listPublic(await this.businesses.idOf(slug), query);
  }
}
