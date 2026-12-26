import {
  type Business as BusinessView,
  BusinessSchema,
  type EmployeeRole,
  type OwnedBusinessDetails,
  OwnedBusinessDetailsSchema,
  type WorkingBusiness,
  WorkingBusinessSchema,
} from '@salonhub/shared';
import type { Business, BusinessLocation, BusinessWorkingHour } from '../database/entities';

const toWire = (business: Business) => ({
  ...business,
  created_at: business.created_at.toISOString(),
  updated_at: business.updated_at.toISOString(),
});

/** The contract drops server-only columns such as `deleted_at`. */
export const toBusinessView = (business: Business): BusinessView =>
  BusinessSchema.parse(toWire(business));

export const toBusinessDetails = (
  business: Business,
  my_role: EmployeeRole,
  location: BusinessLocation | null,
  working_hours: BusinessWorkingHour[],
): OwnedBusinessDetails =>
  OwnedBusinessDetailsSchema.parse({ ...toWire(business), my_role, location, working_hours });

export const toWorkingBusiness = (business: Business, role: EmployeeRole): WorkingBusiness =>
  WorkingBusinessSchema.parse({ ...business, role });
