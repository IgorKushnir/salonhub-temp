import type { LocalizedName } from '@salonhub/shared';
import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('categories')
@Unique(['slug'])
export class Category {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text' })
  slug!: string;

  @Column({ type: 'jsonb' })
  name!: LocalizedName;

  @Column({ type: 'integer', default: 0 })
  sort!: number;

  @Column({ type: 'boolean', default: true })
  is_active!: boolean;
}
