import {
  BUSINESS_STATUSES,
  BUSINESS_TYPES,
  type BusinessPhone,
  type BusinessStatus,
  type BusinessType,
  type Currency,
  type SocialLinks,
  SUPPORTED_CURRENCIES,
} from '@salonhub/shared';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BelongsTo, CheckIn, numericTransformer } from '../columns';
import { Category } from './category.entity';
import { User } from './user.entity';

@Entity('businesses')
// Mapped to `SLUG_TAKEN`. The address of a deleted business is free again.
@Index('uq_businesses_slug', ['slug'], { unique: true, where: '"deleted_at" IS NULL' })
@CheckIn('businesses', 'type', BUSINESS_TYPES)
@CheckIn('businesses', 'status', BUSINESS_STATUSES)
@CheckIn('businesses', 'currency', SUPPORTED_CURRENCIES)
@Check(
  'ck_businesses_booking',
  '"booking_min_lead_minutes" >= 0 AND "booking_max_horizon_days" BETWEEN 1 AND 365',
)
@Check('ck_businesses_rating', '"rating_avg" BETWEEN 0 AND 5 AND "reviews_count" >= 0')
// Public queries require `PUBLISHED`, so they never have to check `deleted_at`.
@Check('ck_businesses_deleted', `"deleted_at" IS NULL OR "status" = 'HIDDEN'`)
// Every waiting business has a place in the list of the admins.
@Check('ck_businesses_submitted', `"status" <> 'PENDING_REVIEW' OR "submitted_at" IS NOT NULL`)
@Index('ix_businesses_pending_review', ['submitted_at', 'id'], {
  where: `"status" = 'PENDING_REVIEW'`,
})
@Index('ix_businesses_published', ['published_at', 'id'], { where: `"status" = 'PUBLISHED'` })
export class Business {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  owner_id!: string;

  @BelongsTo(() => User, 'owner_id', 'RESTRICT')
  owner?: User;

  @Column({ type: 'text' })
  type!: BusinessType;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'text' })
  slug!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Index()
  @Column({ type: 'uuid' })
  category_id!: string;

  @BelongsTo(() => Category, 'category_id', 'RESTRICT')
  category?: Category;

  @Column({ type: 'text', default: 'DRAFT' })
  status!: BusinessStatus;

  @Column({ type: 'text', default: 'UAH' })
  currency!: Currency;

  @Column({ type: 'text', default: 'Europe/Kyiv' })
  timezone!: string;

  @Column({ type: 'jsonb', default: [] })
  phones!: BusinessPhone[];

  @Column({ type: 'jsonb', default: {} })
  social_links!: SocialLinks;

  @Column({ type: 'integer', default: 60 })
  booking_min_lead_minutes!: number;

  @Column({ type: 'integer', default: 60 })
  booking_max_horizon_days!: number;

  @Column({ type: 'numeric', precision: 2, scale: 1, default: 0, transformer: numericTransformer })
  rating_avg!: number;

  @Column({ type: 'integer', default: 0 })
  reviews_count!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at!: Date;

  /** When it last began to wait for approval; `null` when it was never sent. */
  @Column({ type: 'timestamptz', nullable: true })
  submitted_at!: Date | null;

  /** The first approval. Later ones and hiding do not change it. */
  @Column({ type: 'timestamptz', nullable: true })
  published_at!: Date | null;

  /** The name, description or category changed while hidden, so no admin has seen it. */
  @Column({ type: 'boolean', default: false })
  has_unapproved_changes!: boolean;

  /** Set when the owner deleted a business that has history. */
  @Column({ type: 'timestamptz', nullable: true })
  deleted_at!: Date | null;
}
