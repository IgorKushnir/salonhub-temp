import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { DiscountController } from './discount.controller';
import { DiscountService } from './discount.service';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [DiscountController],
  providers: [DiscountService],
})
export class DiscountModule {}
