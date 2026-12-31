import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { AuthResultDto } from '../auth/dto/auth.dto';
import { RateLimitGuard } from '../auth/rate-limit.guard';
import type { Auth } from '../auth/types/auth.types';
import { RegisterUserDto, UpdateUserDto, type UserDto } from './dto/user.dto';
import { UserService } from './user.service';

/** There is deliberately no way to address another person's account. */
@Controller('users')
export class UserController {
  constructor(private readonly users: UserService) {}

  @Post()
  @UseGuards(RateLimitGuard)
  public register(
    @Body() dto: RegisterUserDto,
    @Headers('user-agent') device?: string,
  ): Promise<AuthResultDto> {
    return this.users.register(dto, device);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  public get(@CurrentUser() { user_id }: Auth): Promise<UserDto> {
    return this.users.get(user_id);
  }

  @Patch('me')
  @UseGuards(AuthGuard)
  public update(@CurrentUser() { user_id }: Auth, @Body() dto: UpdateUserDto): Promise<UserDto> {
    return this.users.update(user_id, dto);
  }

  @Delete('me')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  public async remove(@CurrentUser() { user_id }: Auth): Promise<void> {
    await this.users.remove(user_id);
  }
}
