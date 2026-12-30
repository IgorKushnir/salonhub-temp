import { Check, Column, Entity, Exclusion, Index, PrimaryGeneratedColumn } from 'typeorm';
import { BelongsTo, timeTransformer } from '../columns';
import { Employee } from './employee.entity';

@Entity('employee_shifts')
@Index(['employee_id', 'date'])
@Check('ck_employee_shifts_times', '"start" < "end"')
@Exclusion(
  'employee_shifts_no_overlap',
  'USING gist ("employee_id" WITH =, tsrange("date" + "start", "date" + "end") WITH &&)',
)
export class EmployeeShift {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  employee_id!: string;

  @BelongsTo(() => Employee, 'employee_id', 'CASCADE')
  employee?: Employee;

  @Column({ type: 'date' })
  date!: string;

  @Column({ type: 'time', transformer: timeTransformer })
  start!: string;

  @Column({ type: 'time', transformer: timeTransformer })
  end!: string;

  /** Added or edited by hand: generation from a template leaves the date alone. */
  @Column({ type: 'boolean', default: true })
  is_manual!: boolean;
}
