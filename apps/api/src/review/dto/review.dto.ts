import {
  CreateReviewSchema,
  ModerateReviewSchema,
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

// Responses
export class ReviewDto extends createZodDto(ReviewSchema) {}
export class PublicReviewDto extends createZodDto(PublicReviewSchema) {}
