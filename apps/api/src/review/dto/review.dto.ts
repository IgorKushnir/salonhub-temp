import {
  BusinessReviewQuerySchema,
  CreateReviewSchema,
  ModerateReviewSchema,
  MyReviewQuerySchema,
  PublicReviewSchema,
  ReplyToReviewSchema,
  ReviewQuerySchema,
  ReviewSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateReviewDto extends createZodDto(CreateReviewSchema) {}
export class ReplyToReviewDto extends createZodDto(ReplyToReviewSchema) {}
export class ModerateReviewDto extends createZodDto(ModerateReviewSchema) {}
export class ReviewQueryDto extends createZodDto(ReviewQuerySchema) {}

export class MyReviewQueryDto extends createZodDto(MyReviewQuerySchema) {}
export class BusinessReviewQueryDto extends createZodDto(BusinessReviewQuerySchema) {}

// Responses
export class ReviewDto extends createZodDto(ReviewSchema) {}
export class PublicReviewDto extends createZodDto(PublicReviewSchema) {}
