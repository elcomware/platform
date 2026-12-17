import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4328'
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH

export default defineConfig({
  testDir: './tests',
  testIgnore: process.env.REVIEW_SHOTS === '1' ? [] : ['**/review.spec.ts'],
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    launchOptions: executablePath ? { executablePath, args: ['--no-sandbox'] } : {},
  },
  webServer: {
    env: { EW_TEST_MODE: '1' },
    command: 'npm run build && node scripts/test-server.mjs',
    url: baseURL,
    timeout: 120_000,
  },
})
