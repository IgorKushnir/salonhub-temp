import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { BusinessItemParamsDto, BusinessParamsDto } from '../common/dto/id-params.dto';
import {
  CreateEmployeeDto,
  type CreatedInviteDto,
  type StaffEmployeeDto,
  UpdateEmployeeDto,
} from './dto/employee.dto';
import { EmployeeService } from './employee.service';
import { InviteService } from './invite.service';

@Controller('businesses/:business_id/employees')
@UseGuards(AuthGuard)
export class EmployeeController {
  constructor(
    private readonly employees: EmployeeService,
    private readonly invites: InviteService,
  ) {}

  @Get()
  public list(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
  ): Promise<StaffEmployeeDto[]> {
    return this.employees.list(user_id, business_id);
  }

  @Post()
  public create(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Body() dto: CreateEmployeeDto,
  ): Promise<StaffEmployeeDto> {
    return this.employees.create(user_id, business_id, dto);
  }

  @Get(':id')
  public get(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<StaffEmployeeDto> {
    return this.employees.get(user_id, business_id, id);
  }

  @Patch(':id')
  public update(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
    @Body() dto: UpdateEmployeeDto,
  ): Promise<StaffEmployeeDto> {
    return this.employees.update(user_id, business_id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  public remove(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<void> {
    return this.employees.remove(user_id, business_id, id);
  }

  @Post(':id/invite')
  public invite(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<CreatedInviteDto> {
    return this.invites.create(user_id, business_id, id);
  }

  @Delete(':id/invite')
  @HttpCode(204)
  public revokeInvite(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<void> {
    return this.invites.revoke(user_id, business_id, id);
  }
}
