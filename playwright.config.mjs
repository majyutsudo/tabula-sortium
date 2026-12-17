import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  timeout: 30_000,
  expect: { timeout: 8_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [{ name: 'desktop-chromium', testMatch: /(?:storage|acceptance|manual)\.spec\.mjs$/, use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chromium', testMatch: /(?:mobile|manual)\.spec\.mjs$/, use: { ...devices['iPhone 13'], browserName: 'chromium' } },
    { name: 'mobile-webkit', testMatch: /(?:mobile|manual)\.spec\.mjs$/, use: { ...devices['iPhone 13'], browserName: 'webkit' } }],
  webServer: {
    command: 'python3 -m http.server 4173 --bind 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 20_000
  }
});
