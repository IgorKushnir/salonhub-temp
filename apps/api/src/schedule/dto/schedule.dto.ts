import {
  CreateShiftSchema,
  CreateShiftTemplateSchema,
  CreateTimeOffSchema,
  GenerateShiftsSchema,
  ShiftSchema,
  ShiftTemplateSchema,
  TimeOffSchema,
  UpdateShiftSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateShiftDto extends createZodDto(CreateShiftSchema) {}
export class UpdateShiftDto extends createZodDto(UpdateShiftSchema) {}
export class CreateShiftTemplateDto extends createZodDto(CreateShiftTemplateSchema) {}
export class GenerateShiftsDto extends createZodDto(GenerateShiftsSchema) {}
export class CreateTimeOffDto extends createZodDto(CreateTimeOffSchema) {}

// Responses
export class ShiftDto extends createZodDto(ShiftSchema) {}
export class ShiftTemplateDto extends createZodDto(ShiftTemplateSchema) {}
export class TimeOffDto extends createZodDto(TimeOffSchema) {}
