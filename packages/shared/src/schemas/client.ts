import { z } from 'zod';
import {
  DateTimeSchema,
  EmailSchema,
  PaginationSchema,
  PhoneSchema,
  textSchema,
  UuidSchema,
} from './common';

const NameSchema = textSchema(120);
const NotesSchema = textSchema(5000);

/** Staff view: includes the private notes. */
export const ClientSchema = z.object({
  id: UuidSchema,
  business_id: UuidSchema,
  user_id: UuidSchema.nullable(),
  name: NameSchema,
  phone: PhoneSchema.nullable(),
  email: EmailSchema.nullable(),
  notes: NotesSchema.nullable(),
  created_at: DateTimeSchema,
});
export type Client = z.infer<typeof ClientSchema>;

/** What the client themself may see: never the notes. */
export const ClientSelfSchema = ClientSchema.omit({ notes: true });
export type ClientSelf = z.infer<typeof ClientSelfSchema>;

export const CreateClientSchema = z.strictObject({
  business_id: UuidSchema,
  name: NameSchema,
  phone: PhoneSchema.optional(),
  email: EmailSchema.optional(),
  notes: NotesSchema.optional(),
});
export type CreateClientInput = z.input<typeof CreateClientSchema>;

export const UpdateClientSchema = z
  .strictObject({
    name: NameSchema,
    phone: PhoneSchema.nullable(),
    email: EmailSchema.nullable(),
    notes: NotesSchema.nullable(),
  })
  .partial();
export type UpdateClientInput = z.input<typeof UpdateClientSchema>;

export const ClientQuerySchema = PaginationSchema.extend({ search: textSchema(120).optional() });
export type ClientQuery = z.infer<typeof ClientQuerySchema>;
