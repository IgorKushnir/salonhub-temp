import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { Paginated } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { RateLimitGuard } from '../auth/rate-limit.guard';
import type { Auth } from '../auth/types/auth.types';
import { IdParamsDto } from '../common/dto/id-params.dto';
import { type LocationDto, SetLocationDto } from '../location/dto/location.dto';
import { toBusinessView } from './business-view';
import { BusinessService } from './business.service';
import {
  type BusinessDto,
  CreateBusinessDto,
  OwnedBusinessQueryDto,
  type OwnedBusinessDetailsDto,
  SetWorkingHoursDto,
  UpdateBusinessDto,
  type WorkingBusinessDto,
  type WorkingHourDto,
} from './dto/business.dto';

/** Management of the user's own businesses. See PublicBusinessController for what anybody reads. */
@Controller('businesses')
@UseGuards(AuthGuard)
export class BusinessController {
  constructor(private readonly businesses: BusinessService) {}

  @Post()
  @UseGuards(RateLimitGuard)
  public async create(
    @CurrentUser() { user_id }: Auth,
    @Body() dto: CreateBusinessDto,
  ): Promise<BusinessDto> {
    return toBusinessView(await this.businesses.create(user_id, dto));
  }

  @Get('mine')
  public async list(
    @CurrentUser() { user_id }: Auth,
    @Query() query: OwnedBusinessQueryDto,
  ): Promise<Paginated<BusinessDto>> {
    const { items, ...page } = await this.businesses.listOwned(user_id, query);
    return { items: items.map(toBusinessView), ...page };
  }

  @Get('working')
  public working(@CurrentUser() { user_id }: Auth): Promise<WorkingBusinessDto[]> {
    return this.businesses.listWorking(user_id);
  }

  @Get(':id')
  public details(
    @CurrentUser() { user_id }: Auth,
    @Param() { id }: IdParamsDto,
  ): Promise<OwnedBusinessDetailsDto> {
    return this.businesses.details(user_id, id);
  }

  @Patch(':id')
  public async update(
    @CurrentUser() { user_id }: Auth,
    @Param() { id }: IdParamsDto,
    @Body() dto: UpdateBusinessDto,
  ): Promise<BusinessDto> {
    return toBusinessView(await this.businesses.update(user_id, id, dto));
  }

  @Post(':id/submit')
  @HttpCode(200)
  public submit(
    @CurrentUser() { user_id }: Auth,
    @Param() { id }: IdParamsDto,
  ): Promise<OwnedBusinessDetailsDto> {
    return this.businesses.submitForReview(user_id, id);
  }

  @Post(':id/show')
  @HttpCode(200)
  public show(
    @CurrentUser() { user_id }: Auth,
    @Param() { id }: IdParamsDto,
  ): Promise<OwnedBusinessDetailsDto> {
    return this.businesses.show(user_id, id);
  }

  @Post(':id/hide')
  @HttpCode(200)
  public hide(
    @CurrentUser() { user_id }: Auth,
    @Param() { id }: IdParamsDto,
  ): Promise<OwnedBusinessDetailsDto> {
    return this.businesses.hide(user_id, id);
  }

  @Delete(':id')
  @HttpCode(204)
  public async remove(
    @CurrentUser() { user_id }: Auth,
    @Param() { id }: IdParamsDto,
  ): Promise<void> {
    await this.businesses.remove(user_id, id);
  }

  @Put(':id/location')
  public setLocation(
    @CurrentUser() { user_id }: Auth,
    @Param() { id }: IdParamsDto,
    @Body() dto: SetLocationDto,
  ): Promise<LocationDto> {
    return this.businesses.setLocation(user_id, id, dto);
  }

  @Put(':id/working-hours')
  public setWorkingHours(
    @CurrentUser() { user_id }: Auth,
    @Param() { id }: IdParamsDto,
    @Body() dto: SetWorkingHoursDto,
  ): Promise<WorkingHourDto[]> {
    return this.businesses.setWorkingHours(user_id, id, dto);
  }
}
