import {
  type ArgumentMetadata,
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import type { ApiError } from '@salonhub/shared';
import { isZodDto } from './create-zod-dto';

/** Parses every parameter typed with a `createZodDto` class; other parameters pass through. */
@Injectable()
export class ZodValidationPipe implements PipeTransform {
  public transform(value: unknown, { metatype }: ArgumentMetadata): unknown {
    if (!isZodDto(metatype)) return value;
    const result = metatype.schema.safeParse(value);
    if (result.success) return result.data;
    const body: ApiError = {
      statusCode: 400,
      code: 'VALIDATION_FAILED',
      message: 'Validation failed',
      issues: result.error.issues.map(({ path, message }) => ({
        path: path as (string | number)[],
        message,
      })),
    };
    throw new BadRequestException(body);
  }
}
