import { defineConfig } from '@playwright/test';

// Two copies of the project can test at the same time: GLAM_PORT=4185 npm run gate
const port = process.env['GLAM_PORT'] ?? '4175';
const url = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/e2e',
  // Other work often shares this PC, and a page can then take several times longer to open.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  retries: 0,
  workers: 2,
  use: {
    baseURL: url,
    headless: true,
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' }, testMatch: /webkit\.spec\.ts/ },
  ],
  webServer: {
    command: `npx vite preview --outDir dist-qa --port ${port} --strictPort --host 127.0.0.1`,
    url,
    // Never the server of another copy: its game would be tested instead of this one.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
