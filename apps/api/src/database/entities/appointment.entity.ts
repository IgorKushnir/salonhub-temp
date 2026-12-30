import {
  APPOINTMENT_SOURCES,
  APPOINTMENT_STATUSES,
  type AppointmentSource,
  type AppointmentStatus,
  type Currency,
  SUPPORTED_CURRENCIES,
} from '@salonhub/shared';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Exclusion,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Business } from './business.entity';
import { Client } from './client.entity';
import { Employee } from './employee.entity';
import { Procedure } from './procedure.entity';
import { User } from './user.entity';

/** Kept for history: everything an appointment references cannot be deleted. */
@Entity('appointments')
@Index(['business_id', 'starts_at'])
@Index('ix_appointments_booker', ['created_by', 'starts_at'], { where: `"source" = 'ONLINE'` })
@CheckIn('appointments', 'status', APPOINTMENT_STATUSES)
@CheckIn('appointments', 'source', APPOINTMENT_SOURCES)
@CheckIn('appointments', 'currency', SUPPORTED_CURRENCIES)
@Check('ck_appointments_times', '"starts_at" < "ends_at" AND "ends_at" <= "buffer_end_at"')
@Check(
  'ck_appointments_snapshot',
  '"price" >= 0 AND "duration_min" > 0 AND "buffer_after_min" >= 0',
)
// Only a guest, who books online, leaves no creator.
@Check('ck_appointments_creator', `"created_by" IS NOT NULL OR "source" = 'ONLINE'`)
@Exclusion(
  'appointments_no_overlap',
  `USING gist ("employee_id" WITH =, tstzrange("starts_at", "buffer_end_at", '[)') WITH &&) WHERE ("status" <> 'CANCELLED')`,
)
export class Appointment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'RESTRICT')
  business?: Business;

  @Column({ type: 'uuid' })
  employee_id!: string;

  @BelongsTo(() => Employee, 'employee_id', 'RESTRICT')
  employee?: Employee;

  @Index()
  @Column({ type: 'uuid' })
  client_id!: string;

  @BelongsTo(() => Client, 'client_id', 'RESTRICT')
  client?: Client;

  @Index()
  @Column({ type: 'uuid' })
  procedure_id!: string;

  @BelongsTo(() => Procedure, 'procedure_id', 'RESTRICT')
  procedure?: Procedure;

  @Column({ type: 'timestamptz' })
  starts_at!: Date;

  @Column({ type: 'timestamptz' })
  ends_at!: Date;

  @Column({ type: 'timestamptz' })
  buffer_end_at!: Date;

  /** Snapshot taken at booking (see `snapshotAppointment` in shared). */
  @Column({ type: 'integer' })
  price!: number;

  @Column({ type: 'text' })
  currency!: Currency;

  @Column({ type: 'integer' })
  duration_min!: number;

  @Column({ type: 'integer' })
  buffer_after_min!: number;

  @Column({ type: 'text', default: 'SCHEDULED' })
  status!: AppointmentStatus;

  @Column({ type: 'text' })
  source!: AppointmentSource;

  @Column({ type: 'text', nullable: true })
  comment!: string | null;

  @Column({ type: 'uuid', nullable: true })
  created_by!: string | null;

  @BelongsTo(() => User, 'created_by', 'RESTRICT')
  creator?: User;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
