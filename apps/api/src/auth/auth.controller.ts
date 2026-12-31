import { Body, Controller, Headers, HttpCode, Post, UseGuards } from '@nestjs/common';
import { RefreshSessionDto, type TokenPairDto } from '../session/dto/session.dto';
import { SessionService } from '../session/session.service';
import { AuthGuard, CurrentUser } from './auth.guard';
import { AuthService } from './auth.service';
import { type AuthResultDto, LoginDto, ProviderLoginDto } from './dto/auth.dto';
import { RateLimitGuard } from './rate-limit.guard';
import type { Auth } from './types/auth.types';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @Post('login')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  public login(
    @Body() dto: LoginDto,
    @Headers('user-agent') device?: string,
  ): Promise<AuthResultDto> {
    return this.auth.login(dto, device);
  }

  @Post('provider')
  @HttpCode(200)
  @UseGuards(RateLimitGuard)
  public loginWithProvider(
    @Body() dto: ProviderLoginDto,
    @Headers('user-agent') device?: string,
  ): Promise<AuthResultDto> {
    return this.auth.loginWithProvider(dto, device);
  }

  @Post('refresh')
  @HttpCode(200)
  public refresh(@Body() { refresh_token }: RefreshSessionDto): Promise<TokenPairDto> {
    return this.sessions.refresh(refresh_token);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  public logout(@CurrentUser() { session_id }: Auth): Promise<void> {
    return this.sessions.revoke(session_id);
  }
}
