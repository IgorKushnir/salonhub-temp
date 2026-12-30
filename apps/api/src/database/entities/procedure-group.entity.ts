import type { LocalizedName } from '@salonhub/shared';
import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { BelongsTo } from '../columns';
import { Category } from './category.entity';

@Entity('procedure_groups')
@Unique(['category_id', 'slug'])
export class ProcedureGroup {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  category_id!: string;

  @BelongsTo(() => Category, 'category_id', 'RESTRICT')
  category?: Category;

  @Column({ type: 'text' })
  slug!: string;

  @Column({ type: 'jsonb' })
  name!: LocalizedName;

  @Column({ type: 'integer', default: 0 })
  sort!: number;

  @Column({ type: 'boolean', default: true })
  is_active!: boolean;
}
