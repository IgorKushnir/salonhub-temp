import { createTemplate, recreateMigratedDatabase, testDatabaseUrl } from './database';

export default async function setup(): Promise<void> {
  await createTemplate();
  await recreateMigratedDatabase(testDatabaseUrl());
}
