import { defineConfig, devices } from '@playwright/test';
import environments from './config/environments.json';

// The environment comes from TEST_ENV (DEV by default); scripts/run.js sets it.
const name = (process.env.TEST_ENV || 'DEV').toUpperCase() as keyof typeof environments;
const environment = environments[name];
if (!environment || typeof environment === 'string') throw new Error(`Unknown TEST_ENV "${name}" (config/environments.json).`);

export default defineConfig({
  testDir: './tests',
  testIgnore: '**/unit/**',
  timeout: 60_000,
  workers: 1,
  // Never retry: a retry can hide an intermittent defect.
  retries: 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    // Readable progress while the run is going (see the README).
    ['./reporters/live-log-reporter.ts'],
  ],
  use: {
    baseURL: environment.url,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
