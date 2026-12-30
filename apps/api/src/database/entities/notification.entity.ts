import {
  type Locale,
  locales,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_STATUSES,
  NOTIFICATION_TEMPLATES,
  type NotificationChannel,
  type NotificationStatus,
  type NotificationTemplate,
} from '@salonhub/shared';
import { Check, Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Appointment } from './appointment.entity';
import { User } from './user.entity';

@Entity('notifications')
@Index('ix_notifications_due', ['planned_at'], { where: `"status" = 'PENDING'` })
@CheckIn('notifications', 'locale', locales)
@CheckIn('notifications', 'channel', NOTIFICATION_CHANNELS)
@CheckIn('notifications', 'template', NOTIFICATION_TEMPLATES)
@CheckIn('notifications', 'status', NOTIFICATION_STATUSES)
@Check(
  'ck_notifications_recipient',
  '"recipient_user_id" IS NOT NULL OR "recipient_contact" IS NOT NULL',
)
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  appointment_id!: string | null;

  @BelongsTo(() => Appointment, 'appointment_id', 'CASCADE')
  appointment?: Appointment;

  @Column({ type: 'uuid', nullable: true })
  recipient_user_id!: string | null;

  @BelongsTo(() => User, 'recipient_user_id', 'CASCADE')
  recipient_user?: User;

  @Column({ type: 'text', nullable: true })
  recipient_contact!: string | null;

  @Column({ type: 'text' })
  locale!: Locale;

  @Column({ type: 'text' })
  channel!: NotificationChannel;

  @Column({ type: 'text' })
  template!: NotificationTemplate;

  @Column({ type: 'jsonb' })
  payload!: Record<string, string>;

  @Column({ type: 'text', default: 'PENDING' })
  status!: NotificationStatus;

  @Column({ type: 'timestamptz' })
  planned_at!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  sent_at!: Date | null;

  @Column({ type: 'integer', default: 0 })
  attempts!: number;

  @Column({ type: 'text', nullable: true })
  error!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
