import { REVIEW_STATUSES, type ReviewStatus } from '@salonhub/shared';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Appointment } from './appointment.entity';
import { Business } from './business.entity';
import { Employee } from './employee.entity';
import { User } from './user.entity';

@Entity('reviews')
@Unique(['appointment_id'])
@Index(['business_id', 'created_at'])
@CheckIn('reviews', 'status', REVIEW_STATUSES)
@Check('ck_reviews_rating', '"rating" BETWEEN 1 AND 5')
@Check('ck_reviews_reply', '("reply_text" IS NULL) = ("replied_at" IS NULL)')
@Check('ck_reviews_reason', `"status" <> 'HIDDEN' OR "moderation_reason" IS NOT NULL`)
export class Review {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  appointment_id!: string;

  @BelongsTo(() => Appointment, 'appointment_id', 'RESTRICT')
  appointment?: Appointment;

  @Column({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'RESTRICT')
  business?: Business;

  @Index()
  @Column({ type: 'uuid' })
  employee_id!: string;

  @BelongsTo(() => Employee, 'employee_id', 'RESTRICT')
  employee?: Employee;

  @Column({ type: 'uuid' })
  user_id!: string;

  @BelongsTo(() => User, 'user_id', 'RESTRICT')
  user?: User;

  @Column({ type: 'integer' })
  rating!: number;

  @Column({ type: 'text', nullable: true })
  text!: string | null;

  @Column({ type: 'text', nullable: true })
  reply_text!: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  replied_at!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  reply_deleted_at!: Date | null;

  @Column({ type: 'text', default: 'PUBLISHED' })
  status!: ReviewStatus;

  @Column({ type: 'text', nullable: true })
  moderation_reason!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
