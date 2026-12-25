import {
  AcceptEmployeeInviteSchema,
  AssignProcedureSchema,
  CreateEmployeeInviteSchema,
  CreateEmployeeSchema,
  EmployeeInviteSchema,
  EmployeeProcedureSchema,
  EmployeeSchema,
  PublicEmployeeSchema,
  UpdateEmployeeSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateEmployeeDto extends createZodDto(CreateEmployeeSchema) {}
export class UpdateEmployeeDto extends createZodDto(UpdateEmployeeSchema) {}
export class CreateEmployeeInviteDto extends createZodDto(CreateEmployeeInviteSchema) {}
export class AcceptEmployeeInviteDto extends createZodDto(AcceptEmployeeInviteSchema) {}
export class AssignProcedureDto extends createZodDto(AssignProcedureSchema) {}

// Responses
export class EmployeeDto extends createZodDto(EmployeeSchema) {}
export class PublicEmployeeDto extends createZodDto(PublicEmployeeSchema) {}
export class EmployeeInviteDto extends createZodDto(EmployeeInviteSchema) {}
export class EmployeeProcedureDto extends createZodDto(EmployeeProcedureSchema) {}
