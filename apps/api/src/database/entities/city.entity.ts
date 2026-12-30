import type { GeoPoint, LocalizedName } from '@salonhub/shared';
import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { geoTransformer } from '../columns';

@Entity('cities')
@Unique(['slug'])
@Unique(['katottg_code'])
export class City {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text' })
  slug!: string;

  @Column({ type: 'jsonb' })
  name!: LocalizedName;

  @Column({ type: 'boolean', default: true })
  is_active!: boolean;

  /** Code of the state register; empty for a city that an admin added by hand. */
  @Column({ type: 'text', nullable: true })
  katottg_code!: string | null;

  @Column({ type: 'jsonb', nullable: true })
  region!: LocalizedName | null;

  @Column({
    type: 'geography',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
    transformer: geoTransformer,
  })
  center!: GeoPoint | null;

  /** Only for ordering. */
  @Column({ type: 'integer', nullable: true })
  population!: number | null;
}
