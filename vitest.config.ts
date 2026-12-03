import { defineConfig } from 'vitest/config';

import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    setupFiles: ['./vitest.setup.ts'],
    environment: 'node',
    exclude: ['**/node_modules/**', '**/tests/*.spec.ts'],
    include: ['**/tests/*.test.ts', '**/tests/*.test.tsx'],
    testTimeout: 60000,
  },
});
