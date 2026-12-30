import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const local = '/opt/pw-browsers/chromium';
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  workers: 2,
  reporter: 'line',
  use: {
    baseURL: 'http://localhost:4310',
    viewport: { width: 1280, height: 900 },
    ...(existsSync(local) ? { launchOptions: { executablePath: local } } : {}),
  },
  webServer: { command: 'node start.mjs', port: 4310, env: { PORT: '4310', PLATE_NO_OPEN: '1' } },
});
