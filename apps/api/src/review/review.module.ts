import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { BusinessReviewController, ReviewController } from './review.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [ReviewController, BusinessReviewController],
})
export class ReviewModule {}
