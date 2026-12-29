import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Other work often shares this PC, and loading the game afresh for a test can then take several seconds.
    testTimeout: 60_000,
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
