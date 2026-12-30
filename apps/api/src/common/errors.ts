import {
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
  UnauthorizedException,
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

export const unauthorized = (code = 'UNAUTHORIZED', message = 'Sign in to continue') =>
  new UnauthorizedException(body(401, code, message));

export const tooManyRequests = (
  code = 'TOO_MANY_REQUESTS',
  message = 'Too many attempts, try again later',
  extra?: object,
) => new HttpException(body(429, code, message, extra), 429);

export const tooLarge = (code: string, message: string) =>
  new PayloadTooLargeException(body(413, code, message));

export const unavailable = (code: string, message: string) =>
  new ServiceUnavailableException(body(503, code, message));

export const forbidden = (message: string) =>
  new ForbiddenException(body(403, 'FORBIDDEN', message));

export const notFound = (entity: string) =>
  new NotFoundException(body(404, 'NOT_FOUND', `${entity} not found`));
