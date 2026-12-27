import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import type { ReminderPageChannel } from '@salonhub/shared';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import type { Auth } from '../auth/token.service';
import { BusinessParamsDto } from '../common/dto/id-params.dto';
import { SaveReminderSettingsDto } from './dto/reminder.dto';
import { type ReminderSettingsView, ReminderService } from './reminder.service';

@Controller('businesses/:business_id')
@UseGuards(AuthGuard)
export class ReminderController {
  constructor(private readonly reminders: ReminderService) {}

  @Get('reminder-settings')
  settings(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
  ): Promise<ReminderSettingsView> {
    return this.reminders.settings(user_id, business_id);
  }

  @Put('reminder-settings')
  save(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
    @Body() dto: SaveReminderSettingsDto,
  ): Promise<ReminderSettingsView> {
    return this.reminders.save(user_id, business_id, dto);
  }

  @Get('reminder-channels')
  channels(
    @CurrentUser() { user_id }: Auth,
    @Param() { business_id }: BusinessParamsDto,
  ): Promise<ReminderPageChannel[]> {
    return this.reminders.channels(user_id, business_id);
  }
}
