import { connect, recreateDatabase, testDatabaseUrl } from './database';

export default async function setup(): Promise<void> {
  const url = testDatabaseUrl();
  await recreateDatabase(url);
  const dataSource = await connect(url);
  await dataSource.runMigrations();
  await dataSource.destroy();
}
