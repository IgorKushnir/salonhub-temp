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
  CreateProcedureDto,
  type StaffProcedureDto,
  UpdateProcedureDto,
} from './dto/procedure.dto';
import { ProcedureService } from './procedure.service';

@Controller('businesses/:business_id/procedures')
@UseGuards(AuthGuard)
export class ProcedureController {
  constructor(private readonly procedures: ProcedureService) {}

  @Get()
  public list(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
  ): Promise<StaffProcedureDto[]> {
    return this.procedures.list(user_id, business_id);
  }

  @Post()
  public create(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Body() dto: CreateProcedureDto,
  ): Promise<StaffProcedureDto> {
    return this.procedures.create(user_id, business_id, dto);
  }

  @Get(':id')
  public get(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<StaffProcedureDto> {
    return this.procedures.get(user_id, business_id, id);
  }

  @Patch(':id')
  public update(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
    @Body() dto: UpdateProcedureDto,
  ): Promise<StaffProcedureDto> {
    return this.procedures.update(user_id, business_id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  public remove(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id, id }: BusinessItemParamsDto,
  ): Promise<void> {
    return this.procedures.remove(user_id, business_id, id);
  }
}
