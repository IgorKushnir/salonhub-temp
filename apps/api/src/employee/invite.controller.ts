import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { RateLimitGuard } from '../auth/rate-limit.guard';
import type { Auth } from '../auth/types/auth.types';
import { type AcceptedInviteDto, type InvitePreviewDto, InviteTokenDto } from './dto/employee.dto';
import { InviteService } from './invite.service';

/** For the person who has a link. The token is sent in the body, so it is not in access logs. */
@Controller('invites')
@UseGuards(RateLimitGuard)
export class InviteController {
  constructor(private readonly invites: InviteService) {}

  @Post('preview')
  @HttpCode(200)
  public preview(@Body() { token }: InviteTokenDto): Promise<InvitePreviewDto> {
    return this.invites.preview(token);
  }

  @Post('accept')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  public accept(
    @CurrentUser() { user_id }: Auth,
    @Body() { token }: InviteTokenDto,
  ): Promise<AcceptedInviteDto> {
    return this.invites.accept(user_id, token);
  }
}
