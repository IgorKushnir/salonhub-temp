import {
  AcceptedInviteSchema,
  AssignProcedureSchema,
  CreatedInviteSchema,
  CreateEmployeeSchema,
  InvitePreviewSchema,
  InviteTokenInputSchema,
  PublicEmployeeSchema,
  StaffEmployeeSchema,
  UpdateEmployeeSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateEmployeeDto extends createZodDto(CreateEmployeeSchema) {}
export class UpdateEmployeeDto extends createZodDto(UpdateEmployeeSchema) {}
export class AssignProcedureDto extends createZodDto(AssignProcedureSchema) {}
export class InviteTokenDto extends createZodDto(InviteTokenInputSchema) {}

// Responses
export class StaffEmployeeDto extends createZodDto(StaffEmployeeSchema) {}
export class PublicEmployeeDto extends createZodDto(PublicEmployeeSchema) {}
export class CreatedInviteDto extends createZodDto(CreatedInviteSchema) {}
export class InvitePreviewDto extends createZodDto(InvitePreviewSchema) {}
export class AcceptedInviteDto extends createZodDto(AcceptedInviteSchema) {}
