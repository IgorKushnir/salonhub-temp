import { z } from 'zod';
import { BusinessSchema, WorkingHourSchema } from './business';
import { EmployeeRoleSchema, PublicEmployeeSchema } from './employee';
import { LocationSchema } from './location';
import { PublicProcedureSchema } from './procedure';

/** Item of the public search: no owner data. */
export const PublicBusinessSchema = BusinessSchema.omit({ owner_id: true, status: true });
export type PublicBusiness = z.infer<typeof PublicBusinessSchema>;

/** Everything the management pages of one business show, for its staff. */
export const OwnedBusinessDetailsSchema = BusinessSchema.extend({
  /** Decides what the pages offer; the API checks the role anyway. */
  my_role: EmployeeRoleSchema,
  location: LocationSchema.nullable(),
  working_hours: z.array(WorkingHourSchema),
});
export type OwnedBusinessDetails = z.infer<typeof OwnedBusinessDetailsSchema>;

/** A business of somebody else where the user works. */
export const WorkingBusinessSchema = BusinessSchema.pick({
  id: true,
  name: true,
  type: true,
  category_id: true,
  status: true,
}).extend({ role: EmployeeRoleSchema.exclude(['OWNER']) });
export type WorkingBusiness = z.infer<typeof WorkingBusinessSchema>;

/** Public profile page: active procedures and bookable employees only. */
export const PublicBusinessDetailsSchema = PublicBusinessSchema.extend({
  location: LocationSchema.nullable(),
  working_hours: z.array(WorkingHourSchema),
  procedures: z.array(PublicProcedureSchema),
  employees: z.array(PublicEmployeeSchema),
});
export type PublicBusinessDetails = z.infer<typeof PublicBusinessDetailsSchema>;
