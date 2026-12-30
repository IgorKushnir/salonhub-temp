import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/types/auth.types';
import { IdParamsDto } from '../common/dto/id-params.dto';
import { AdminInviteService } from './admin-invite.service';
import { AdminGuard } from './admin.guard';
import { AdminService } from './admin.service';
import {
  type AdminDto,
  type AdminInviteDto,
  CreateAdminInviteDto,
  type CreatedAdminInviteDto,
} from './dto/admin.dto';

/** Who is an admin and who is invited to be one. */
@Controller('admin')
@UseGuards(AuthGuard, AdminGuard)
export class AdminController {
  constructor(
    private readonly admins: AdminService,
    private readonly invites: AdminInviteService,
  ) {}

  @Get('admins')
  list(): Promise<AdminDto[]> {
    return this.admins.list();
  }

  @Delete('admins/:id')
  @HttpCode(204)
  remove(@CurrentUser() { user_id }: Auth, @Param() { id }: IdParamsDto): Promise<void> {
    return this.admins.remove(user_id, id);
  }

  @Get('invites')
  listInvites(): Promise<AdminInviteDto[]> {
    return this.invites.list();
  }

  @Post('invites')
  invite(
    @CurrentUser() { user_id }: Auth,
    @Body() { email }: CreateAdminInviteDto,
  ): Promise<CreatedAdminInviteDto> {
    return this.invites.create(email, user_id);
  }

  @Delete('invites/:id')
  @HttpCode(204)
  revoke(@Param() { id }: IdParamsDto): Promise<void> {
    return this.invites.revoke(id);
  }
}
