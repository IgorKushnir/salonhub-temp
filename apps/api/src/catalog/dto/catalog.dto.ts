import {
  CatalogQuerySchema,
  CategorySchema,
  CityCategoriesQuerySchema,
  CreateCategorySchema,
  CreateProcedureGroupSchema,
  ProcedureGroupSchema,
  UpdateCategorySchema,
  UpdateProcedureGroupSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateCategoryDto extends createZodDto(CreateCategorySchema) {}
export class UpdateCategoryDto extends createZodDto(UpdateCategorySchema) {}
export class CreateProcedureGroupDto extends createZodDto(CreateProcedureGroupSchema) {}
export class UpdateProcedureGroupDto extends createZodDto(UpdateProcedureGroupSchema) {}
export class CatalogQueryDto extends createZodDto(CatalogQuerySchema) {}
export class CityCategoriesQueryDto extends createZodDto(CityCategoriesQuerySchema) {}

// Responses
export class CategoryDto extends createZodDto(CategorySchema) {}
export class ProcedureGroupDto extends createZodDto(ProcedureGroupSchema) {}
