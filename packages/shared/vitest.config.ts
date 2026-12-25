import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Contracts and rules are framework-free, so they run without the (slow to start) DOM environment.
const contracts = ['src/schemas/**/*.test.ts', 'src/rules/**/*.test.ts'];

export default defineConfig({
  plugins: [react()],
  test: {
    projects: [
      { extends: true, test: { name: 'contracts', environment: 'node', include: contracts } },
      {
        extends: true,
        test: {
          name: 'ui',
          environment: 'jsdom',
          setupFiles: ['./vitest.setup.ts'],
          include: ['src/**/*.test.{ts,tsx}'],
          exclude: contracts,
        },
      },
    ],
  },
});
