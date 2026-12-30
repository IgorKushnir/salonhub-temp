import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { RateLimitGuard } from '../auth/rate-limit.guard';
import type { Auth } from '../auth/types/auth.types';
import { BusinessItemParamsDto, BusinessParamsDto } from '../common/dto/id-params.dto';
import {
  BusinessImageQueryDto,
  type PublicImageDto,
  UploadBusinessImageDto,
} from './dto/media.dto';
import { ImageUpload } from './image-upload';
import { MediaUploadService } from './media-upload.service';
import type { ReceivedFile } from './types/media.types';

/** Images of a business, its procedures and its employees. */
@Controller('businesses/:business_id/media')
export class MediaController {
  constructor(private readonly uploads: MediaUploadService) {}

  @Get()
  @UseGuards(AuthGuard)
  list(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Query() query: BusinessImageQueryDto,
  ): Promise<PublicImageDto[]> {
    return this.uploads.list(user_id, business_id, query);
  }

  /** A gallery is filled with one request per photo, so the limit is higher than elsewhere. */
  @Post()
  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @UseGuards(RateLimitGuard, AuthGuard)
  @ImageUpload()
  upload(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Body() dto: UploadBusinessImageDto,
    @UploadedFile() file?: ReceivedFile,
  ): Promise<PublicImageDto> {
    return this.uploads.upload(user_id, business_id, dto, file);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  remove(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<void> {
    return this.uploads.remove(user_id, business_id, id);
  }
}
