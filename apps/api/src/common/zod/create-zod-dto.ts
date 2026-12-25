type ParseResult<Output> =
  | { success: true; data: Output }
  | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };

/** The part of a Zod schema the API needs; schemas themselves come from `@salonhub/shared`. */
interface Schema<Output> {
  safeParse(value: unknown): ParseResult<Output>;
}

/** A class Nest can use as a parameter type that also carries its Zod schema at runtime. */
export interface ZodDto<Output> {
  new (): Output;
  readonly schema: Schema<Output>;
}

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
