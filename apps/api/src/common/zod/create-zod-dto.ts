import type { Schema, ZodDto } from '../types/zod-dto.types';

/** `class CreateUserDto extends createZodDto(CreateUserSchema) {}` */
export function createZodDto<Output>(schema: Schema<Output>): ZodDto<Output> {
  class Dto {
    static readonly schema = schema;
  }
  return Dto as unknown as ZodDto<Output>;
}

export function isZodDto(value: unknown): value is ZodDto<unknown> {
  return typeof value === 'function' && 'schema' in value;
}
