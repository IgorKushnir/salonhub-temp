import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DomainModule } from '../domain.module';
import { BookingController } from './booking.controller';
import { PublicBookingController } from './public-booking.controller';

@Module({
  imports: [AuthModule, DomainModule],
  controllers: [PublicBookingController, BookingController],
})
export class BookingModule {}
