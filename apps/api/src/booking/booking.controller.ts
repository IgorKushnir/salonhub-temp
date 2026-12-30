import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AppointmentService } from '../appointment/appointment.service';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { RateLimitGuard } from '../auth/rate-limit.guard';
import type { Auth } from '../auth/types/auth.types';
import { BookingService } from './booking.service';
import {
  type ClientAppointmentDto,
  CreateGuestAppointmentDto,
  CreateOnlineAppointmentDto,
  RequestBookingCodeDto,
} from './dto/booking.dto';

/**
 * Visits booked by clients. Guests have an address of their own: with one for both, an expired
 * token would turn a booking with an account into one of a guest.
 */
@Controller('bookings')
@UseGuards(RateLimitGuard)
export class BookingController {
  constructor(
    private readonly bookings: BookingService,
    private readonly appointments: AppointmentService,
  ) {}

  @Post()
  @UseGuards(AuthGuard)
  public book(
    @CurrentUser() { user_id }: Auth,
    @Body() dto: CreateOnlineAppointmentDto,
  ): Promise<ClientAppointmentDto> {
    return this.appointments.bookOnline(dto, { user_id });
  }

  @Post('guest/code')
  @HttpCode(204)
  public requestCode(@Body() dto: RequestBookingCodeDto): Promise<void> {
    return this.bookings.requestCode(dto);
  }

  @Post('guest')
  public bookAsGuest(@Body() dto: CreateGuestAppointmentDto): Promise<ClientAppointmentDto> {
    return this.bookings.bookAsGuest(dto);
  }
}
