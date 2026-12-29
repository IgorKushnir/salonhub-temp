import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { MyReviewController } from './my-review.controller';
import { BusinessReviewController, ReviewController } from './review.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [ReviewController, BusinessReviewController, MyReviewController],
})
export class ReviewModule {}
