import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { ReminderSettings } from '../database/entities';

@Injectable()
export class ReminderSettingsRepository {
  public findByBusiness(
    manager: EntityManager,
    business_id: string,
  ): Promise<ReminderSettings | null> {
    return manager.findOneBy(ReminderSettings, { business_id });
  }

  /** Creates the settings of the business or replaces them as a whole. */
  public async save(
    manager: EntityManager,
    values: Pick<ReminderSettings, 'business_id' | 'offsets' | 'channels' | 'copy_to_roles'>,
  ): Promise<ReminderSettings> {
    await manager.upsert(ReminderSettings, values, ['business_id']);
    return manager.findOneByOrFail(ReminderSettings, { business_id: values.business_id });
  }
}
