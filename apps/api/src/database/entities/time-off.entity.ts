import { TIME_OFF_TYPES, type TimeOffType } from '@salonhub/shared';
import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Employee } from './employee.entity';

@Entity('time_off')
@Index(['employee_id', 'starts_at'])
@CheckIn('time_off', 'type', TIME_OFF_TYPES)
@Check('ck_time_off_times', '"starts_at" < "ends_at"')
export class TimeOff {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  employee_id!: string;

  @BelongsTo(() => Employee, 'employee_id', 'CASCADE')
  employee?: Employee;

  @Column({ type: 'timestamptz' })
  starts_at!: Date;

  @Column({ type: 'timestamptz' })
  ends_at!: Date;

  @Column({ type: 'text' })
  type!: TimeOffType;

  @Column({ type: 'text', nullable: true })
  note!: string | null;
}
