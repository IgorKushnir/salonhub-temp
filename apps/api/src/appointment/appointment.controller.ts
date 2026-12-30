import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import type { Paginated } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { BusinessItemParamsDto, BusinessParamsDto } from '../common/dto/id-params.dto';
import { AppointmentService } from './appointment.service';
import {
  AppointmentQueryDto,
  type BusyTimeDto,
  BusyTimesQueryDto,
  CalendarQueryDto,
  CreateManualAppointmentDto,
  type StaffAppointmentDto,
  UpdateAppointmentDto,
  UpdateAppointmentStatusDto,
} from './dto/appointment.dto';

/** Visits are never deleted: cancelling frees the time and keeps the history. */
@Controller('businesses/:business_id')
@UseGuards(AuthGuard)
export class AppointmentController {
  constructor(private readonly appointments: AppointmentService) {}

  @Get('appointments')
  public list(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Query() query: AppointmentQueryDto,
  ): Promise<Paginated<StaffAppointmentDto>> {
    return this.appointments.list(user_id, business_id, query);
  }

  @Post('appointments')
  public create(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Body() dto: CreateManualAppointmentDto,
  ): Promise<StaffAppointmentDto> {
    return this.appointments.create(user_id, business_id, dto);
  }

  /** Above `appointments/:id`, which would otherwise take `calendar` for an id. */
  @Get('appointments/calendar')
  public calendar(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Query() query: CalendarQueryDto,
  ): Promise<StaffAppointmentDto[]> {
    return this.appointments.calendar(user_id, business_id, query);
  }

  @Get('appointments/:id')
  public get(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<StaffAppointmentDto> {
    return this.appointments.get(user_id, business_id, id);
  }

  @Patch('appointments/:id')
  public update(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
    @Body() dto: UpdateAppointmentDto,
  ): Promise<StaffAppointmentDto> {
    return this.appointments.update(user_id, business_id, id, dto);
  }

  @Patch('appointments/:id/status')
  public updateStatus(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
    @Body() { status }: UpdateAppointmentStatusDto,
  ): Promise<StaffAppointmentDto> {
    return this.appointments.updateStatus(user_id, business_id, id, status);
  }

  @Get('employees/:id/busy-times')
  public busyTimes(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
    @Query() { date }: BusyTimesQueryDto,
  ): Promise<BusyTimeDto[]> {
    return this.appointments.busyTimes(user_id, business_id, id, date);
  }
}
