import { defineConfig } from '@playwright/test';

/** Checks of the pure logic (story planning, safety check). No browser: `npm run test:unit`. */
export default defineConfig({
  testDir: './tests/unit',
  testMatch: '**/*.unit.ts',
  retries: 0,
  reporter: [['list']],
});
