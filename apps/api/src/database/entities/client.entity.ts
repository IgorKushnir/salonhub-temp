import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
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
export class Client {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ type: 'uuid' }) business_id!: string;
  @BelongsTo(() => Business, 'business_id', 'CASCADE') business?: Business;
  @Index() @Column({ type: 'uuid', nullable: true }) user_id!: string | null;
  @BelongsTo(() => User, 'user_id', 'SET NULL') user?: User;
  @Column({ type: 'text' }) name!: string;
  @Column({ type: 'text', nullable: true }) phone!: string | null;
  @Column({ type: 'text', nullable: true }) email!: string | null;
  /** Visible to the business staff only. */
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @CreateDateColumn({ type: 'timestamptz' }) created_at!: Date;
}
