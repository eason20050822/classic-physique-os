import { defineConfig } from '@playwright/test'
const baseURL =
  process.env.FORMA_URL || 'http://127.0.0.1:' + (process.env.FORMA_PORT ?? 4178) + '/classic-physique-os/'
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: process.env.CI || process.env.FORMA_URL ? 2 : 3,
  timeout: process.env.FORMA_URL ? 90000 : 60000,
  expect: { timeout: 9000 },
  forbidOnly: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    reducedMotion: 'reduce',
    actionTimeout: 13000,
    navigationTimeout: 40000,
    browserName: 'chromium',
  },
  webServer: process.env.FORMA_URL
    ? undefined
    : {
        command: 'node scripts/preview.mjs',
        url: baseURL,
        reuseExistingServer: false,
        timeout: 15000,
      },
})
