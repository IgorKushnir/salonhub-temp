import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { AppointmentController } from './appointment.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [AppointmentController],
})
export class AppointmentModule {}
