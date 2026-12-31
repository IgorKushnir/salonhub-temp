export type ParseResult<Output> =
  | { success: true; data: Output }
  | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };

/** The part of a Zod schema the API needs; schemas themselves come from `@salonhub/shared`. */
export interface Schema<Output> {
  safeParse(value: unknown): ParseResult<Output>;
}

/** A class Nest can use as a parameter type that also carries its Zod schema at runtime. */
export interface ZodDto<Output> {
  new (): Output;
  readonly schema: Schema<Output>;
}
