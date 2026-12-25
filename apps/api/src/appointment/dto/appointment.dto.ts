import {
  AppointmentQuerySchema,
  AppointmentSchema,
  ClientAppointmentSchema,
  CreateManualAppointmentSchema,
  CreateOnlineAppointmentSchema,
  RescheduleAppointmentSchema,
  UpdateAppointmentStatusSchema,
} from '@salonhub/shared';
import { createZodDto } from '../../common/zod';

// Requests
export class CreateOnlineAppointmentDto extends createZodDto(CreateOnlineAppointmentSchema) {}
export class CreateManualAppointmentDto extends createZodDto(CreateManualAppointmentSchema) {}
export class RescheduleAppointmentDto extends createZodDto(RescheduleAppointmentSchema) {}
export class UpdateAppointmentStatusDto extends createZodDto(UpdateAppointmentStatusSchema) {}
export class AppointmentQueryDto extends createZodDto(AppointmentQuerySchema) {}

// Responses
export class AppointmentDto extends createZodDto(AppointmentSchema) {}
export class ClientAppointmentDto extends createZodDto(ClientAppointmentSchema) {}
