import { z } from 'zod';
import { EmailSchema } from './common';

/** No minimum length: a short password is simply wrong. */
export const LoginSchema = z.strictObject({
  email: EmailSchema,
  password: z.string().min(1).max(128),
});
export type LoginInput = z.input<typeof LoginSchema>;
