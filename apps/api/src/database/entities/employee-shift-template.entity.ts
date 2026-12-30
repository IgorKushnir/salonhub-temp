import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { BelongsTo, timeTransformer } from '../columns';
import { Employee } from './employee.entity';

@Entity('employee_shift_templates')
@Index(['employee_id', 'weekday'])
@Check('ck_employee_shift_templates_weekday', '"weekday" BETWEEN 1 AND 7')
@Check('ck_employee_shift_templates_times', '"start" < "end"')
export class EmployeeShiftTemplate {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  employee_id!: string;

  @BelongsTo(() => Employee, 'employee_id', 'CASCADE')
  employee?: Employee;

  @Column({ type: 'integer' })
  weekday!: number;

  @Column({ type: 'time', transformer: timeTransformer })
  start!: string;

  @Column({ type: 'time', transformer: timeTransformer })
  end!: string;
}
