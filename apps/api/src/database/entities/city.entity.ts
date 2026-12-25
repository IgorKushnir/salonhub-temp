import type { LocalizedName } from '@salonhub/shared';
import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('cities')
@Unique(['slug'])
export class City {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ type: 'text' }) slug!: string;
  @Column({ type: 'jsonb' }) name!: LocalizedName;
  @Column({ type: 'boolean', default: true }) is_active!: boolean;
}
