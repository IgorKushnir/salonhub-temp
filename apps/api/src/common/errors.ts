import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';

/** Domain errors with the stable `code` clients rely on (see `ApiError` in shared). */
const body = (statusCode: number, code: string, message: string, extra?: object) => ({
  statusCode,
  code,
  message,
  ...extra,
});

export const conflict = (code: string, message: string, extra?: object) =>
  new ConflictException(body(409, code, message, extra));

export const unprocessable = (code: string, message: string, extra?: object) =>
  new UnprocessableEntityException(body(422, code, message, extra));

export const forbidden = (message: string) =>
  new ForbiddenException(body(403, 'FORBIDDEN', message));

export const notFound = (entity: string) =>
  new NotFoundException(body(404, 'NOT_FOUND', `${entity} not found`));
