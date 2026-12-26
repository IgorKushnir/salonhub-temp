import {
  AppointmentQuerySchema,
  AppointmentSchema,
  BusyTimeSchema,
  BusyTimesQuerySchema,
  CalendarQuerySchema,
  ClientAppointmentSchema,
  CreateManualAppointmentSchema,
  CreateOnlineAppointmentSchema,
  StaffAppointmentSchema,
  UpdateAppointmentSchema,
  UpdateAppointmentStatusSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateOnlineAppointmentDto extends createZodDto(CreateOnlineAppointmentSchema) {}
export class CreateManualAppointmentDto extends createZodDto(CreateManualAppointmentSchema) {}
export class UpdateAppointmentDto extends createZodDto(UpdateAppointmentSchema) {}
export class UpdateAppointmentStatusDto extends createZodDto(UpdateAppointmentStatusSchema) {}
export class AppointmentQueryDto extends createZodDto(AppointmentQuerySchema) {}
export class CalendarQueryDto extends createZodDto(CalendarQuerySchema) {}
export class BusyTimesQueryDto extends createZodDto(BusyTimesQuerySchema) {}

// Responses
export class AppointmentDto extends createZodDto(AppointmentSchema) {}
export class StaffAppointmentDto extends createZodDto(StaffAppointmentSchema) {}
export class BusyTimeDto extends createZodDto(BusyTimeSchema) {}
export class ClientAppointmentDto extends createZodDto(ClientAppointmentSchema) {}
