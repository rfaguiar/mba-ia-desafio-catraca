import { defineConfig } from '@playwright/test';
import { loadEnvFile } from 'node:process';

loadEnvFile('.env.test');

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['list']],
  use: {
    baseURL: process.env['WEB_BASE_URL'] ?? 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
  },
});
