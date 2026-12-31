import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { BelongsTo, timeTransformer } from '../columns';
import { Business } from './business.entity';

@Entity('business_working_hours')
@Unique(['business_id', 'weekday'])
@Check('ck_business_working_hours_weekday', '"weekday" BETWEEN 1 AND 7')
@Check(
  'ck_business_working_hours_times',
  '"is_closed" OR ("opens_at" IS NOT NULL AND "closes_at" IS NOT NULL AND "opens_at" < "closes_at")',
)
export class BusinessWorkingHour {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'CASCADE')
  business?: Business;

  @Column({ type: 'integer' })
  weekday!: number;

  @Column({ type: 'time', nullable: true, transformer: timeTransformer })
  opens_at!: string | null;

  @Column({ type: 'time', nullable: true, transformer: timeTransformer })
  closes_at!: string | null;

  @Column({ type: 'boolean', default: false })
  is_closed!: boolean;
}
