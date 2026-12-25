import type { INestApplication } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { DatabaseExceptionFilter } from './common/filters/database-exception.filter';
import { ZodValidationPipe } from './common/zod';

/** Global behaviour shared by the server and the tests. */
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(new ZodValidationPipe());
  app.useGlobalFilters(new DatabaseExceptionFilter(app.get(HttpAdapterHost).httpAdapter));
}
