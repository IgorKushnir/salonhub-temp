import { Injectable } from '@nestjs/common';
import type { ReminderPageChannel } from '@salonhub/shared';
import { DataSource } from 'typeorm';
import { unprocessable } from '../common/errors';
import { ReminderSettings } from '../database/entities';
import { assertCanManage } from '../employee/permissions';
import { BusinessAccessService } from '../business/business-access.service';
import { SmsSender } from '../sms/sms-sender';
import type { SaveReminderSettingsDto } from './dto/reminder.dto';
import { ReminderSettingsRepository } from './reminder-settings.repository';
import type { ReminderSettingsView } from './types/reminder.types';

/**
 * The channels the platform can send. SMS is there when `SMS_SENDER` names a sender. Email has no
 * sender yet, so it is never offered; when one is added, its check goes here.
 */
export function availableChannels(sms: Pick<SmsSender, 'enabled'>): ReminderPageChannel[] {
  return sms.enabled ? ['SMS'] : [];
}

const view = (row: ReminderSettings | null): ReminderSettingsView => ({
  offsets: row?.offsets ?? [],
  channels: (row?.channels ?? []).filter(
    (channel): channel is ReminderPageChannel => channel === 'SMS' || channel === 'EMAIL',
  ),
  copy_to_roles: row?.copy_to_roles ?? [],
});

@Injectable()
export class ReminderService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly access: BusinessAccessService,
    private readonly sms: SmsSender,
    private readonly reminderSettingsRepository: ReminderSettingsRepository,
  ) {}

  public async settings(user_id: string, business_id: string): Promise<ReminderSettingsView> {
    const actor = await this.access.actor(user_id, business_id);
    assertCanManage(actor);
    return view(
      await this.reminderSettingsRepository.findByBusiness(this.dataSource.manager, business_id),
    );
  }

  public async channels(user_id: string, business_id: string): Promise<ReminderPageChannel[]> {
    const actor = await this.access.actor(user_id, business_id);
    assertCanManage(actor);
    return availableChannels(this.sms);
  }

  /**
   * Replaces the whole settings. The business lock serializes saves. A channel without a provider is
   * refused, so a saved reminder can always be sent.
   */
  public save(
    user_id: string,
    business_id: string,
    dto: SaveReminderSettingsDto,
  ): Promise<ReminderSettingsView> {
    return this.dataSource.transaction(async (manager) => {
      const { actor } = await this.access.enter(manager, user_id, business_id);
      assertCanManage(actor);
      const offered = availableChannels(this.sms);
      const unavailable = dto.channels.filter((channel) => !offered.includes(channel));
      if (unavailable.length) {
        throw unprocessable(
          'REMINDER_CHANNEL_UNAVAILABLE',
          'A channel without a provider cannot be turned on',
          { channels: unavailable },
        );
      }
      const saved = await this.reminderSettingsRepository.save(manager, {
        business_id,
        offsets: dto.offsets,
        channels: dto.channels,
        copy_to_roles: dto.copy_to_roles,
      });
      return view(saved);
    });
  }
}
