import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { RateLimitGuard } from '../auth/rate-limit.guard';
import type { Auth } from '../auth/types/auth.types';
import { InviteTokenDto } from '../employee/dto/employee.dto';
import { AdminInviteService } from './admin-invite.service';
import type { AdminInvitePreviewDto } from './dto/admin.dto';

/**
 * For the person who has a link and is not an admin yet, so it is not below `/admin`. The token is
 * sent in the body, so it is not in access logs.
 */
@Controller('admin-invites')
@UseGuards(RateLimitGuard)
export class InvitedAdminController {
  constructor(private readonly invites: AdminInviteService) {}

  @Post('preview')
  @HttpCode(200)
  public preview(@Body() { token }: InviteTokenDto): Promise<AdminInvitePreviewDto> {
    return this.invites.preview(token);
  }

  @Post('accept')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  public accept(
    @CurrentUser() { user_id }: Auth,
    @Body() { token }: InviteTokenDto,
  ): Promise<void> {
    return this.invites.accept(user_id, token);
  }
}
