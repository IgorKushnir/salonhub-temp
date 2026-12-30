import { INVITE_STATUSES, type InviteStatus } from '@salonhub/shared';
import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Employee } from './employee.entity';

@Entity('employee_invites')
@Unique(['token_hash'])
@Index('uq_employee_invites_pending', ['employee_id'], {
  unique: true,
  where: `"status" = 'PENDING'`,
})
@CheckIn('employee_invites', 'status', INVITE_STATUSES)
export class EmployeeInvite {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  employee_id!: string;

  @BelongsTo(() => Employee, 'employee_id', 'CASCADE')
  employee?: Employee;

  @Column({ type: 'text' })
  email!: string;

  @Column({ type: 'text' })
  token_hash!: string;

  @Column({ type: 'text', default: 'PENDING' })
  status!: InviteStatus;

  @Column({ type: 'timestamptz' })
  expires_at!: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
