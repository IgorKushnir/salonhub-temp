import {
  CreateProcedureSchema,
  ProcedureQuerySchema,
  ProcedureSchema,
  PublicProcedureSchema,
  UpdateProcedureSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateProcedureDto extends createZodDto(CreateProcedureSchema) {}
export class UpdateProcedureDto extends createZodDto(UpdateProcedureSchema) {}
export class ProcedureQueryDto extends createZodDto(ProcedureQuerySchema) {}

// Responses
export class ProcedureDto extends createZodDto(ProcedureSchema) {}
export class PublicProcedureDto extends createZodDto(PublicProcedureSchema) {}
