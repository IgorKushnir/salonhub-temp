import { Controller, Get, Param, Query } from '@nestjs/common';
import { BookingService } from './booking.service';
import {
  type BookingOptionsDto,
  BookingParamsDto,
  type FreeDayDto,
  FreeTimesQueryDto,
} from './dto/booking.dto';

/** What can be booked, without an account. */
@Controller('businesses/by-slug/:slug/procedures/:id')
export class PublicBookingController {
  constructor(private readonly bookings: BookingService) {}

  @Get('booking')
  public options(@Param() { slug, id }: BookingParamsDto): Promise<BookingOptionsDto> {
    return this.bookings.options(slug, id);
  }

  @Get('free-times')
  public freeTimes(
    @Param() { slug, id }: BookingParamsDto,
    @Query() query: FreeTimesQueryDto,
  ): Promise<FreeDayDto[]> {
    return this.bookings.freeTimes(slug, id, query);
  }
}
