import { Check, Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { BelongsTo } from '../columns';
import { Business } from './business.entity';
import { User } from './user.entity';

@Entity('clients')
@Index('uq_clients_phone', ['business_id', 'phone'], { unique: true, where: '"phone" IS NOT NULL' })
// Unique on (business_id, lower(email)); an expression index, so it exists only in the migration.
@Index('uq_clients_email', { synchronize: false })
@Index('uq_clients_user', ['business_id', 'user_id'], {
  unique: true,
  where: '"user_id" IS NOT NULL',
})
// Nobody can forget a part of the personal data when a client is deleted.
@Check(
  'ck_clients_deleted',
  '"deleted_at" IS NULL OR ("phone" IS NULL AND "email" IS NULL AND "notes" IS NULL AND "user_id" IS NULL)',
)
export class Client {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'CASCADE')
  business?: Business;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  user_id!: string | null;

  @BelongsTo(() => User, 'user_id', 'SET NULL')
  user?: User;

  @Column({ type: 'text' })
  first_name!: string;

  @Column({ type: 'text', nullable: true })
  last_name!: string | null;

  @Column({ type: 'text', nullable: true })
  phone!: string | null;

  @Column({ type: 'text', nullable: true })
  email!: string | null;

  /** Visible to the business staff only. */
  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  /** Anonymized, because appointments still refer to the record. */
  @Column({ type: 'timestamptz', nullable: true })
  deleted_at!: Date | null;
}
