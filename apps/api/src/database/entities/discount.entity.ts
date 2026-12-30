import { DISCOUNT_TYPES, type DiscountType } from '@salonhub/shared';
import { Check, Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { BelongsTo, CheckIn } from '../columns';
import { Business } from './business.entity';

/** A ready discount that the business chooses when a visit is completed. */
@Entity('discounts')
@Unique('uq_discounts_business_name', ['business_id', 'name'])
@CheckIn('discounts', 'type', DISCOUNT_TYPES)
@Check('ck_discounts_name', `"name" = btrim("name") AND char_length("name") BETWEEN 1 AND 80`)
// A percent is 1 to 100 with no currency; a fixed amount is positive and has the business currency.
@Check(
  'ck_discounts_size',
  `CASE WHEN "type" = 'PERCENT'
     THEN "size" BETWEEN 1 AND 100 AND "currency" IS NULL
     ELSE "size" > 0 AND "currency" IS NOT NULL END`,
)
export class Discount {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'CASCADE')
  business?: Business;

  @Column({ type: 'text' })
  name!: string;

  @Column({ type: 'text' })
  type!: DiscountType;

  /** Percent, or minor units of `currency` for a fixed amount. */
  @Column({ type: 'integer' })
  size!: number;

  /** Copied from the business for a fixed amount; `null` for a percent. */
  @Column({ type: 'text', nullable: true })
  currency!: string | null;

  /** Keeps the order of the list. */
  @Column({ type: 'integer' })
  position!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
