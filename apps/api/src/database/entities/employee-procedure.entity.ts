import { Check, Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { BelongsTo } from '../columns';
import { Employee } from './employee.entity';
import { Procedure } from './procedure.entity';

@Entity('employee_procedures')
@Check('ck_employee_procedures_overrides', '"price" > 0 AND "duration_min" > 0')
export class EmployeeProcedure {
  @PrimaryColumn({ type: 'uuid' })
  employee_id!: string;

  @BelongsTo(() => Employee, 'employee_id', 'CASCADE')
  employee?: Employee;

  @Index()
  @PrimaryColumn({ type: 'uuid' })
  procedure_id!: string;

  @BelongsTo(() => Procedure, 'procedure_id', 'CASCADE')
  procedure?: Procedure;

  /** Overrides; `null` means the procedure's own value. */
  @Column({ type: 'integer', nullable: true })
  price!: number | null;

  @Column({ type: 'integer', nullable: true })
  duration_min!: number | null;
}
