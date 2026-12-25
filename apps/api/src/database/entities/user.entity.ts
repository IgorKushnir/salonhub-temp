import { type Locale, locales } from '@salonhub/shared';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Media } from './media.entity';

@Entity('users')
// Unique on lower(email); an expression index, so it exists only in the migration.
@Index('uq_users_email', { synchronize: false })
@Unique(['phone'])
@CheckIn('users', 'locale', locales)
@Check('ck_users_contact', '"email" IS NOT NULL OR "phone" IS NOT NULL')
export class User {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ type: 'text', nullable: true }) email!: string | null;
  @Column({ type: 'text', nullable: true }) phone!: string | null;
  @Column({ type: 'text' }) name!: string;
  @Column({ type: 'uuid', nullable: true }) avatar!: string | null;
  @BelongsTo(() => Media, 'avatar', 'SET NULL') avatar_media?: Media;
  @Column({ type: 'text', default: 'en' }) locale!: Locale;
  /** Argon2id hash; `null` when the user has no password. Never returned to clients. */
  @Column({ type: 'text', nullable: true }) password_hash!: string | null;
  @CreateDateColumn({ type: 'timestamptz' }) created_at!: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updated_at!: Date;
}
