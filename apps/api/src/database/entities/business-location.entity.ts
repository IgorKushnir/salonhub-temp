import type { GeoPoint } from '@salonhub/shared';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { BelongsTo } from '../columns';
import { Business } from './business.entity';
import { City } from './city.entity';
import { District } from './district.entity';

/** TypeORM reads and writes geography as GeoJSON; the contract uses `{ lng, lat }`. */
const geoTransformer = {
  to: (geo?: GeoPoint) => geo && { type: 'Point', coordinates: [geo.lng, geo.lat] },
  from: (point?: { coordinates: [number, number] }) =>
    point && { lng: point.coordinates[0], lat: point.coordinates[1] },
};

@Entity('business_locations')
@Unique(['business_id'])
export class BusinessLocation {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ type: 'uuid' }) business_id!: string;
  @BelongsTo(() => Business, 'business_id', 'CASCADE') business?: Business;
  @Column({ type: 'text' }) address!: string;
  @Column({ type: 'text', nullable: true }) place_id!: string | null;
  @Index() @Column({ type: 'uuid' }) city_id!: string;
  @BelongsTo(() => City, 'city_id', 'RESTRICT') city?: City;
  @Column({ type: 'uuid', nullable: true }) district_id!: string | null;
  /** Composite, so the district must belong to the chosen city. */
  @ManyToOne(() => District, { onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'district_id', referencedColumnName: 'id' },
    { name: 'city_id', referencedColumnName: 'city_id' },
  ])
  district?: District;
  @Index({ spatial: true })
  @Column({
    type: 'geography',
    spatialFeatureType: 'Point',
    srid: 4326,
    transformer: geoTransformer,
  })
  geo!: GeoPoint;
  @Column({ type: 'text', nullable: true }) directions_note!: string | null;
}
