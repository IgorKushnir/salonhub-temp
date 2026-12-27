import {
  type Business as BusinessView,
  BusinessSchema,
  type EmployeeRole,
  type OwnedBusinessDetails,
  OwnedBusinessDetailsSchema,
  type ReviewRequirement,
  type WorkingBusiness,
  WorkingBusinessSchema,
} from '@salonhub/shared';
import type {
  Business,
  BusinessLocation,
  BusinessWorkingHour,
  ModerationEvent,
} from '../database/entities';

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
  parts: {
    my_role: EmployeeRole;
    location: BusinessLocation | null;
    working_hours: BusinessWorkingHour[];
    missing_for_review: ReviewRequirement[];
    decision: ModerationEvent | null;
  },
): OwnedBusinessDetails => {
  const { decision, ...rest } = parts;
  return OwnedBusinessDetailsSchema.parse({
    ...toWire(business),
    ...rest,
    submitted_at: business.submitted_at?.toISOString() ?? null,
    latest_decision: decision && {
      ...decision,
      created_at: decision.created_at.toISOString(),
    },
  });
};

export const toWorkingBusiness = (business: Business, role: EmployeeRole): WorkingBusiness =>
  WorkingBusinessSchema.parse({ ...business, role });
