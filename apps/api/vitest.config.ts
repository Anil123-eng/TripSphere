import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['./tests/setup.ts'],
    testTimeout: 60000,
    hookTimeout: 60000,
    deps: {
      inline: ['@tripsphere/api']
    }
  },
  esbuild: {
    target: 'es2022'
  }
});
