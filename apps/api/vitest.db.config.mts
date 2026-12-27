import { configDefaults, defineConfig } from 'vitest/config';

const speed = 'src/**/*-speed.db.test.ts';
// Only against tests that hang: a busy computer makes the slow ones take several times longer.
const timeouts = { testTimeout: 60_000, hookTimeout: 60_000 };

// Runs against a separate `<database>_test` database that global setup recreates and migrates.
export default defineConfig({
  test: {
    globalSetup: ['src/test/global-setup.ts'],
    // The other half of the computer is for Postgres.
    maxWorkers: '50%',
    projects: [
      {
        test: {
          name: 'db',
          include: ['src/**/*.db.test.ts'],
          exclude: [...configDefaults.exclude, speed],
          ...timeouts,
        },
      },
      // After all others: tests that measure time must not share the computer with them.
      { test: { name: 'speed', include: [speed], sequence: { groupOrder: 1 }, ...timeouts } },
    ],
  },
});
