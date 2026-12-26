import type { GeoPoint } from '@salonhub/shared';
import {
  Check,
  JoinColumn,
  ManyToOne,
  type ObjectType,
  type RelationOptions,
  type ValueTransformer,
} from 'typeorm';

/** `CHECK` limiting a text column to the values of a shared enum array. */
export const CheckIn = (table: string, column: string, values: readonly string[]) =>
  Check(`ck_${table}_${column}`, `"${column}" IN (${values.map((v) => `'${v}'`).join(', ')})`);

/** Foreign key on a column the entity also declares with `@Column`. */
export function BelongsTo<T>(
  target: () => ObjectType<T>,
  column: string,
  onDelete: RelationOptions['onDelete'],
): PropertyDecorator {
  return (entity, property) => {
    ManyToOne(target, { onDelete })(entity, property as string);
    JoinColumn({ name: column })(entity, property as string);
  };
}

/** PostgreSQL returns `time` as `HH:mm:ss`; the contracts use `HH:mm`. */
export const timeTransformer: ValueTransformer = {
  to: (value: unknown) => value,
  from: (value: string | null) => value?.slice(0, 5) ?? null,
};

/** PostgreSQL returns `numeric` as text. */
export const numericTransformer: ValueTransformer = {
  to: (value: unknown) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

/** TypeORM reads and writes geography as GeoJSON; the contract uses `{ lng, lat }`. */
export const geoTransformer: ValueTransformer = {
  to: (geo?: GeoPoint | null) => geo && { type: 'Point', coordinates: [geo.lng, geo.lat] },
  from: (point?: { coordinates: [number, number] } | null) =>
    point && { lng: point.coordinates[0], lat: point.coordinates[1] },
};
