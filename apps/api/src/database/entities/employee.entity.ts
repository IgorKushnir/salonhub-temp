import { EMPLOYEE_ROLES, type EmployeeRole } from '@salonhub/shared';
import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Business } from './business.entity';
import { User } from './user.entity';

@Entity('employees')
@Index('uq_employees_owner', ['business_id'], { unique: true, where: `"role" = 'OWNER'` })
@CheckIn('employees', 'role', EMPLOYEE_ROLES)
export class Employee {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Index() @Column({ type: 'uuid' }) business_id!: string;
  @BelongsTo(() => Business, 'business_id', 'CASCADE') business?: Business;
  @Index() @Column({ type: 'uuid', nullable: true }) user_id!: string | null;
  @BelongsTo(() => User, 'user_id', 'SET NULL') user?: User;
  @Column({ type: 'text' }) first_name!: string;
  @Column({ type: 'text' }) last_name!: string;
  @Column({ type: 'text', nullable: true }) position!: string | null;
  @Column({ type: 'text' }) role!: EmployeeRole;
  @Column({ type: 'text', nullable: true }) phone!: string | null;
  @Column({ type: 'text', nullable: true }) email!: string | null;
  @Column({ type: 'date', nullable: true }) start_date!: string | null;
  @Column({ type: 'boolean', default: true }) bookable!: boolean;
}
