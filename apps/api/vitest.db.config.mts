import { defineConfig } from 'vitest/config';

// Runs against a separate `<database>_test` database that global setup recreates and migrates.
export default defineConfig({
  test: {
    include: ['src/**/*.db.test.ts'],
    globalSetup: ['src/test/global-setup.ts'],
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
