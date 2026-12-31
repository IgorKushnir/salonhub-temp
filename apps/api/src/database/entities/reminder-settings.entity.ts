import type { EmployeeRole, NotificationChannel } from '@salonhub/shared';
import { Column, Entity, PrimaryColumn } from 'typeorm';
import { BelongsTo } from '../columns';
import { Business } from './business.entity';

@Entity('reminder_settings')
export class ReminderSettings {
  @PrimaryColumn({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'CASCADE')
  business?: Business;

  @Column({ type: 'integer', array: true, default: [] })
  offsets!: number[];

  @Column({ type: 'text', array: true, default: [] })
  channels!: NotificationChannel[];

  @Column({ type: 'text', array: true, default: [] })
  copy_to_roles!: EmployeeRole[];
}
