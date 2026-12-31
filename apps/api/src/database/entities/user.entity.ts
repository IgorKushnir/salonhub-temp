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
@Check('ck_users_contact', '"email" IS NOT NULL OR "phone" IS NOT NULL OR "deleted_at" IS NOT NULL')
@Check('ck_users_admin_deleted', '"deleted_at" IS NULL OR NOT "is_admin"')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text', nullable: true })
  email!: string | null;

  @Column({ type: 'text', nullable: true })
  phone!: string | null;

  @Column({ type: 'text' })
  first_name!: string;

  @Column({ type: 'text', nullable: true })
  last_name!: string | null;

  @Column({ type: 'date', nullable: true })
  birthday!: string | null;

  @Column({ type: 'boolean', default: false })
  news_subscribed!: boolean;

  @Column({ type: 'uuid', nullable: true })
  avatar!: string | null;

  @BelongsTo(() => Media, 'avatar', 'SET NULL')
  avatar_media?: Media;

  @Column({ type: 'text', default: 'ua' })
  locale!: Locale;

  /** Changed only by accepting an admin invite, by removal and by deleting the account. */
  @Column({ type: 'boolean', default: false })
  is_admin!: boolean;

  /** Argon2id hash; `null` when the user has no password. Never returned to clients. */
  @Column({ type: 'text', nullable: true })
  password_hash!: string | null;

  /** When the owner proved the email; `null` for an email only typed at registration. */
  @Column({ type: 'timestamptz', nullable: true })
  email_verified_at!: Date | null;

  /** Set when the account was anonymized. */
  @Column({ type: 'timestamptz', nullable: true })
  deleted_at!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;
}
