import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { RateLimitGuard } from '../auth/rate-limit.guard';
import type { Auth } from '../auth/types/auth.types';
import { IdParamsDto } from '../common/dto/id-params.dto';
import type { PublicImageDto } from './dto/media.dto';
import { ImageUpload } from './image-upload';
import { MediaUploadService } from './media-upload.service';
import type { ReceivedFile } from './types/media.types';

/** The avatar of the signed-in user. */
@Controller('users/me/media')
export class UserMediaController {
  constructor(private readonly uploads: MediaUploadService) {}

  @Get()
  @UseGuards(AuthGuard)
  list(@CurrentUser() { user_id }: Auth): Promise<PublicImageDto[]> {
    return this.uploads.listOwn(user_id);
  }

  @Post()
  @UseGuards(RateLimitGuard, AuthGuard)
  @ImageUpload()
  upload(
    @CurrentUser() { user_id }: Auth,
    @UploadedFile() file?: ReceivedFile,
  ): Promise<PublicImageDto> {
    return this.uploads.uploadOwn(user_id, file);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  remove(@CurrentUser() { user_id }: Auth, @Param() { id }: IdParamsDto): Promise<void> {
    return this.uploads.removeOwn(user_id, id);
  }
}
