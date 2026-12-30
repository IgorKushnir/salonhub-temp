import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { DisabledImageStorage, ImageStorage } from '../media/image-storage';

type Class<T> = new (...args: never[]) => T;

/** A service with everything it depends on, for tests that need no HTTP application. */
export function createService<T>(db: DataSource, type: Class<T>): T {
  const dependencies = (Reflect.getMetadata('design:paramtypes', type) ?? []) as Class<unknown>[];
  const args = dependencies.map((dependency) => {
    if (dependency === DataSource) return db;
    if (dependency === (ImageStorage as unknown)) return new DisabledImageStorage();
    return createService(db, dependency);
  });
  return new type(...(args as never[]));
}
