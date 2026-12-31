import { MODERATION_ACTIONS, type ModerationAction } from '@salonhub/shared';
import {
  BeforeRemove,
  BeforeUpdate,
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Business } from './business.entity';
import { User } from './user.entity';

/** Insert-only: the hook refuses changes made through entities, a trigger refuses all others. */
@Entity('moderation_events')
@Index(['business_id', 'created_at'])
@CheckIn('moderation_events', 'action', MODERATION_ACTIONS)
@Check('ck_moderation_events_reason', `"action" NOT IN ('REJECT', 'HIDE') OR "reason" IS NOT NULL`)
export class ModerationEvent {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'RESTRICT')
  business?: Business;

  @Column({ type: 'text' })
  action!: ModerationAction;

  @Column({ type: 'uuid' })
  admin_id!: string;

  @BelongsTo(() => User, 'admin_id', 'RESTRICT')
  admin?: User;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @BeforeUpdate()
  @BeforeRemove()
  public refuseChange(): void {
    throw new Error('Moderation events cannot be changed or deleted');
  }
}
