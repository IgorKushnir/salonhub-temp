import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { VisitController } from './visit.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [VisitController],
})
export class VisitModule {}
