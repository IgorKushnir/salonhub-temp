import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { EmployeeController } from './employee.controller';
import { InviteController } from './invite.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [EmployeeController, InviteController],
})
export class EmployeeModule {}
