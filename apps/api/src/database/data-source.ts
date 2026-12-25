import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { databaseOptions, loadEnv } from './options';

// Used by the TypeORM CLI and the seed. The Nest app uses the same options in DatabaseModule.
loadEnv();
export default new DataSource(databaseOptions());
