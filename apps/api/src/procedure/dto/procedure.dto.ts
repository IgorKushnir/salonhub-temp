import {
  CreateProcedureSchema,
  PublicProcedureSchema,
  StaffProcedureSchema,
  UpdateProcedureSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateProcedureDto extends createZodDto(CreateProcedureSchema) {}
export class UpdateProcedureDto extends createZodDto(UpdateProcedureSchema) {}

// Responses
export class StaffProcedureDto extends createZodDto(StaffProcedureSchema) {}
export class PublicProcedureDto extends createZodDto(PublicProcedureSchema) {}
