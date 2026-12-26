import { z } from 'zod';
import {
  DateTimeSchema,
  EmailSchema,
  emptyAsNull,
  PaginationSchema,
  PhoneSchema,
  textSchema,
  UuidSchema,
} from './common';
import { FormPhoneSchema } from './identity';

/** The same limits as for the names of a user, which are copied here after an online booking. */
export const ClientNameSchema = textSchema(80);
const NotesSchema = textSchema(5000);

const nullable = {
  last_name: ClientNameSchema.nullable(),
  phone: PhoneSchema.nullable(),
  email: EmailSchema.nullable(),
  notes: NotesSchema.nullable(),
};

/** Staff view: includes the private notes. */
export const ClientSchema = z.object({
  id: UuidSchema,
  business_id: UuidSchema,
  user_id: UuidSchema.nullable(),
  first_name: ClientNameSchema,
  ...nullable,
  created_at: DateTimeSchema,
});
export type Client = z.infer<typeof ClientSchema>;

/** What the client themself may see: never the notes. */
export const ClientSelfSchema = ClientSchema.omit({ notes: true });
export type ClientSelf = z.infer<typeof ClientSelfSchema>;

/** `last_visit` is the latest visit that is not cancelled, upcoming ones included. */
export const ClientListItemSchema = ClientSchema.omit({ notes: true }).extend({
  last_visit: z.object({ starts_at: DateTimeSchema, ends_at: DateTimeSchema }).nullable(),
});
export type ClientListItem = z.infer<typeof ClientListItemSchema>;

/** The business comes from the address of the request. */
export const CreateClientSchema = z.strictObject({
  first_name: ClientNameSchema,
  last_name: ClientNameSchema.optional(),
  phone: PhoneSchema.optional(),
  email: EmailSchema.optional(),
  notes: NotesSchema.optional(),
});
export type CreateClientInput = z.input<typeof CreateClientSchema>;

export const UpdateClientSchema = z
  .strictObject({ first_name: ClientNameSchema, ...nullable })
  .partial();
export type UpdateClientInput = z.input<typeof UpdateClientSchema>;

/** The client pages: empty texts mean "not set", and a phone must be a complete Ukrainian number. */
export const ClientFormSchema = z.strictObject({
  first_name: ClientNameSchema,
  last_name: emptyAsNull(ClientNameSchema),
  phone: emptyAsNull(FormPhoneSchema),
  email: emptyAsNull(EmailSchema),
  notes: emptyAsNull(NotesSchema),
});
/** For a stored client: their phone may be foreign, and stays valid until it is changed. */
export const editClientFormSchema = (phone: string | null) =>
  phone
    ? ClientFormSchema.extend({ phone: z.union([z.literal(phone), ClientFormSchema.shape.phone]) })
    : ClientFormSchema;
export type ClientFormInput = z.input<typeof ClientFormSchema>;
export type ClientFormOutput = z.output<typeof ClientFormSchema>;

export const ClientQuerySchema = PaginationSchema.extend({ search: textSchema(120).optional() });
export type ClientQuery = z.infer<typeof ClientQuerySchema>;
