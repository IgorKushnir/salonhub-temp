import { defineConfig } from 'vitest/config';

// Unit tests: no database needed. Database tests are `*.db.test.ts` (see vitest.db.config.ts).
export default defineConfig({
  test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'], exclude: ['src/**/*.db.test.ts'] },
});
