import type { LocalizedName } from '@salonhub/shared';
import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { BelongsTo } from '../columns';
import { City } from './city.entity';

@Entity('districts')
@Unique(['city_id', 'slug'])
// Target of the location foreign key that keeps a district inside the chosen city.
@Unique(['id', 'city_id'])
export class District {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  city_id!: string;

  @BelongsTo(() => City, 'city_id', 'RESTRICT')
  city?: City;

  @Column({ type: 'text' })
  slug!: string;

  @Column({ type: 'jsonb' })
  name!: LocalizedName;
}
