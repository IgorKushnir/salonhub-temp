import { INVITE_STATUSES, type InviteStatus } from '@salonhub/shared';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { User } from './user.entity';

@Entity('admin_invites')
@Unique(['token_hash'])
// One pending invite per lower(email); an expression index, so it exists only in the migration.
@Index('uq_admin_invites_pending', { synchronize: false })
@CheckIn('admin_invites', 'status', INVITE_STATUSES)
export class AdminInvite {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text' })
  email!: string;

  @Column({ type: 'text' })
  token_hash!: string;

  @Column({ type: 'text', default: 'PENDING' })
  status!: InviteStatus;

  @Column({ type: 'timestamptz' })
  expires_at!: Date;

  /** `null` for an invite of the server command. */
  @Column({ type: 'uuid', nullable: true })
  created_by!: string | null;

  @BelongsTo(() => User, 'created_by', 'SET NULL')
  creator?: User | null;

  @Column({ type: 'uuid', nullable: true })
  accepted_by!: string | null;

  @BelongsTo(() => User, 'accepted_by', 'SET NULL')
  admin?: User | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
