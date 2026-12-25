import {
  PRICE_TYPES,
  type PriceType,
  PROCEDURE_STATUSES,
  type ProcedureStatus,
} from '@salonhub/shared';
import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Business } from './business.entity';
import { ProcedureGroup } from './procedure-group.entity';
import { ProcedureTemplate } from './procedure-template.entity';

@Entity('procedures')
@CheckIn('procedures', 'price_type', PRICE_TYPES)
@CheckIn('procedures', 'status', PROCEDURE_STATUSES)
@Check('ck_procedures_name', '"template_id" IS NOT NULL OR "custom_name" IS NOT NULL')
@Check('ck_procedures_times', '"duration_min" > 0 AND "buffer_after_min" >= 0')
@Check(
  'ck_procedures_price',
  `CASE WHEN "price_type" = 'FREE' THEN "price" IS NULL ELSE "price" IS NOT NULL AND "price" > 0 END`,
)
export class Procedure {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Index() @Column({ type: 'uuid' }) business_id!: string;
  @BelongsTo(() => Business, 'business_id', 'CASCADE') business?: Business;
  @Column({ type: 'uuid', nullable: true }) template_id!: string | null;
  @BelongsTo(() => ProcedureTemplate, 'template_id', 'RESTRICT') template?: ProcedureTemplate;
  @Column({ type: 'text', nullable: true }) custom_name!: string | null;
  @Index() @Column({ type: 'uuid' }) group_id!: string;
  @BelongsTo(() => ProcedureGroup, 'group_id', 'RESTRICT') group?: ProcedureGroup;
  @Column({ type: 'integer' }) duration_min!: number;
  @Column({ type: 'integer', default: 0 }) buffer_after_min!: number;
  /** Minor units of the business currency; `null` when free. */
  @Column({ type: 'integer', nullable: true }) price!: number | null;
  @Column({ type: 'text' }) price_type!: PriceType;
  @Column({ type: 'boolean', default: true }) online_booking!: boolean;
  @Column({ type: 'text' }) status!: ProcedureStatus;
}
