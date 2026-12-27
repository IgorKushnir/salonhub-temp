import {
  BookingOptionsSchema,
  BookingParamsSchema,
  ClientAppointmentSchema,
  CreateGuestAppointmentSchema,
  CreateOnlineAppointmentSchema,
  FreeDaySchema,
  FreeTimesQuerySchema,
  RequestBookingCodeSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class BookingParamsDto extends createZodDto(BookingParamsSchema) {}
export class FreeTimesQueryDto extends createZodDto(FreeTimesQuerySchema) {}
export class CreateOnlineAppointmentDto extends createZodDto(CreateOnlineAppointmentSchema) {}
export class RequestBookingCodeDto extends createZodDto(RequestBookingCodeSchema) {}
export class CreateGuestAppointmentDto extends createZodDto(CreateGuestAppointmentSchema) {}

// Responses
export class BookingOptionsDto extends createZodDto(BookingOptionsSchema) {}
export class FreeDayDto extends createZodDto(FreeDaySchema) {}
export class ClientAppointmentDto extends createZodDto(ClientAppointmentSchema) {}
