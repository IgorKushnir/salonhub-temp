import type { LocalizedName } from '@salonhub/shared';
import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { BelongsTo } from '../columns';
import { ProcedureGroup } from './procedure-group.entity';

@Entity('procedure_templates')
@Unique(['group_id', 'slug'])
@Check('ck_procedure_templates_duration', '"suggested_duration_min" > 0')
export class ProcedureTemplate {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ type: 'uuid' }) group_id!: string;
  @BelongsTo(() => ProcedureGroup, 'group_id', 'RESTRICT') group?: ProcedureGroup;
  @Column({ type: 'text' }) slug!: string;
  @Column({ type: 'jsonb' }) name!: LocalizedName;
  @Column({ type: 'integer', default: 0 }) sort!: number;
  @Column({ type: 'boolean', default: true }) is_active!: boolean;
  @Column({ type: 'integer', nullable: true }) suggested_duration_min!: number | null;
}
