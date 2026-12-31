import {
  PRICE_TYPES,
  type PriceType,
  PROCEDURE_STATUSES,
  type ProcedureStatus,
} from '@salonhub/shared';
import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Business } from './business.entity';
import { CatalogSuggestion } from './catalog-suggestion.entity';
import { ProcedureGroup } from './procedure-group.entity';

@Entity('procedures')
@CheckIn('procedures', 'price_type', PRICE_TYPES)
@CheckIn('procedures', 'status', PROCEDURE_STATUSES)
@Check('ck_procedures_times', '"duration_min" > 0 AND "buffer_after_min" >= 0')
@Check(
  'ck_procedures_price',
  `CASE WHEN "price_type" = 'FREE' THEN "price" IS NULL ELSE "price" IS NOT NULL AND "price" > 0 END`,
)
// Queries for active procedures never have to check `deleted_at`.
@Check('ck_procedures_deleted', `"deleted_at" IS NULL OR "status" = 'INACTIVE'`)
export class Procedure {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'CASCADE')
  business?: Business;

  @Column({ type: 'text' })
  name!: string;

  @Index()
  @Column({ type: 'uuid' })
  group_id!: string;

  @BelongsTo(() => ProcedureGroup, 'group_id', 'RESTRICT')
  group?: ProcedureGroup;

  /**
   * The suggestion it waits for in the group `other`, or that was rejected. An approval moves the
   * procedure and clears it. All who write it hold the lock of the business.
   */
  @Index()
  @Column({ type: 'uuid', nullable: true })
  suggestion_id!: string | null;

  @BelongsTo(() => CatalogSuggestion, 'suggestion_id', 'SET NULL')
  suggestion?: CatalogSuggestion | null;

  @Column({ type: 'integer' })
  duration_min!: number;

  @Column({ type: 'integer', default: 0 })
  buffer_after_min!: number;

  /** Minor units of the business currency; `null` when free. */
  @Column({ type: 'integer', nullable: true })
  price!: number | null;

  @Column({ type: 'text' })
  price_type!: PriceType;

  @Column({ type: 'boolean', default: true })
  online_booking!: boolean;

  @Column({ type: 'text', default: 'ACTIVE' })
  status!: ProcedureStatus;

  /** Set when a procedure with appointments was deleted. */
  @Column({ type: 'timestamptz', nullable: true })
  deleted_at!: Date | null;
}
