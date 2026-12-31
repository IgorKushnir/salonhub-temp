import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard } from '../auth/auth.guard';
import { RateLimitGuard } from '../auth/rate-limit.guard';
import { IdParamsDto, SlugParamsDto } from '../common/dto/id-params.dto';
import {
  AddressQueryDto,
  type AddressSuggestionDto,
  type CityDto,
  CityQueryDto,
  type CityWithCountDto,
  type CityWithDistrictsDto,
} from '../location/dto/location.dto';
import { CityService } from './city.service';

@Controller('cities')
export class CityController {
  constructor(private readonly cities: CityService) {}

  @Get()
  public search(@Query() query: CityQueryDto): Promise<CityDto[]> {
    return this.cities.search(query);
  }

  @Get('with-businesses')
  public withBusinesses(): Promise<CityWithCountDto[]> {
    return this.cities.withBusinesses();
  }

  @Get('by-slug/:slug')
  public bySlug(@Param() { slug }: SlugParamsDto): Promise<CityWithDistrictsDto> {
    return this.cities.bySlug(slug);
  }

  @Get(':id')
  public get(@Param() { id }: IdParamsDto): Promise<CityWithDistrictsDto> {
    return this.cities.get(id);
  }

  /** Called while the user types, so the limit is higher than for other endpoints. */
  @Get(':id/addresses')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @UseGuards(RateLimitGuard, AuthGuard)
  public addresses(
    @Param() { id }: IdParamsDto,
    @Query() query: AddressQueryDto,
  ): Promise<AddressSuggestionDto[]> {
    return this.cities.addresses(id, query);
  }
}
