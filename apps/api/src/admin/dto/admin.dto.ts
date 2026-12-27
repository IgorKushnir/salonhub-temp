import {
  AdminBusinessDetailsSchema,
  AdminBusinessItemSchema,
  AdminInvitePreviewSchema,
  AdminInviteSchema,
  AdminSchema,
  AdminSuggestionSchema,
  CreateAdminInviteSchema,
  CreatedAdminInviteSchema,
  PaginationSchema,
  type ReviewDecision,
  ReviewDecisionSchema,
  type SuggestionDecision,
  SuggestionDecisionSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateAdminInviteDto extends createZodDto(CreateAdminInviteSchema) {}
export class PaginationDto extends createZodDto(PaginationSchema) {}
// A class cannot extend a union type, so these are values with a type of the same name.
export const ReviewDecisionDto = createZodDto(ReviewDecisionSchema);
export type ReviewDecisionDto = ReviewDecision;
export const SuggestionDecisionDto = createZodDto(SuggestionDecisionSchema);
export type SuggestionDecisionDto = SuggestionDecision;

// Responses
export class AdminSuggestionDto extends createZodDto(AdminSuggestionSchema) {}
export class AdminBusinessItemDto extends createZodDto(AdminBusinessItemSchema) {}
export class AdminBusinessDetailsDto extends createZodDto(AdminBusinessDetailsSchema) {}
export class AdminDto extends createZodDto(AdminSchema) {}
export class AdminInviteDto extends createZodDto(AdminInviteSchema) {}
export class CreatedAdminInviteDto extends createZodDto(CreatedAdminInviteSchema) {}
export class AdminInvitePreviewDto extends createZodDto(AdminInvitePreviewSchema) {}
