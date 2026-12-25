import {
  CatalogQuerySchema,
  CategorySchema,
  CreateCategorySchema,
  CreateProcedureGroupSchema,
  CreateProcedureTemplateSchema,
  ProcedureGroupSchema,
  ProcedureTemplateSchema,
  UpdateCategorySchema,
  UpdateProcedureGroupSchema,
  UpdateProcedureTemplateSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateCategoryDto extends createZodDto(CreateCategorySchema) {}
export class UpdateCategoryDto extends createZodDto(UpdateCategorySchema) {}
export class CreateProcedureGroupDto extends createZodDto(CreateProcedureGroupSchema) {}
export class UpdateProcedureGroupDto extends createZodDto(UpdateProcedureGroupSchema) {}
export class CreateProcedureTemplateDto extends createZodDto(CreateProcedureTemplateSchema) {}
export class UpdateProcedureTemplateDto extends createZodDto(UpdateProcedureTemplateSchema) {}
export class CatalogQueryDto extends createZodDto(CatalogQuerySchema) {}

// Responses
export class CategoryDto extends createZodDto(CategorySchema) {}
export class ProcedureGroupDto extends createZodDto(ProcedureGroupSchema) {}
export class ProcedureTemplateDto extends createZodDto(ProcedureTemplateSchema) {}
