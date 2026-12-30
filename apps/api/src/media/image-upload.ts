import {
  applyDecorators,
  type ArgumentsHost,
  Catch,
  PayloadTooLargeException,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { FileInterceptor } from '@nestjs/platform-express';
import { MAX_IMAGE_BYTES } from '@salonhub/shared';
import { tooLarge } from '../common/errors';

/** The part of a Multer file that is used. */
export interface ReceivedFile {
  buffer: Buffer;
}

/** Gives the error of Multer a code, like all other errors. */
@Catch(PayloadTooLargeException)
class TooLargeFilter extends BaseExceptionFilter {
  override catch(_error: PayloadTooLargeException, host: ArgumentsHost) {
    super.catch(tooLarge('IMAGE_TOO_LARGE', 'The image is larger than 10 MB'), host);
  }
}

/** The endpoint takes one image in the field `file` of a multipart form. */
export const ImageUpload = () =>
  applyDecorators(
    UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } })),
    UseFilters(TooLargeFilter),
  );
