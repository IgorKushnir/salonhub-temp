import { Column, CreateDateColumn, Entity, Index, PrimaryColumn } from 'typeorm';
import { BelongsTo } from '../columns';
import { Business } from './business.entity';

/**
 * An earlier web address of a business that has been public. It is not reserved: a public business
 * that uses the slug now comes first.
 */
@Entity('business_slug_redirects')
export class BusinessSlugRedirect {
  @PrimaryColumn({ type: 'text' })
  slug!: string;

  @Index()
  @Column({ type: 'uuid' })
  business_id!: string;

  @BelongsTo(() => Business, 'business_id', 'CASCADE')
  business?: Business;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at!: Date;
}
