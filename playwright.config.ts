
import { defineConfig, devices } from '@playwright/test';
import { TEST_LETTERS } from './tests/letter-fixture';

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH ?? '/usr/bin/chromium';

export default defineConfig({
  testDir: './tests/e2e',

  fullyParallel: true,
  forbidOnly: !!process.env.CI,

  retries: process.env.CI ? 2 : 0,
  workers: 2,

  timeout: 30_000,

  expect: {
    timeout: 10_000,
  },

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],

  use: {
    baseURL: 'http://localhost:34179',

    headless: true,
    serviceWorkers: 'allow',

    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',

    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
    },
  },

  projects: [
    {
      name: 'desktop-chromium',
      use: {
        ...devices['Desktop Chrome'],
      },
    },
    {
      name: 'mobile-android',
      use: {
        ...devices['Pixel 7'],
      },
    },
    {
      name: 'mobile-iphone-viewport',
      use: {
        ...devices['iPhone 13'],
        browserName: 'chromium',
        defaultBrowserType: 'chromium',
      },
    },
  ],

  webServer: {
    command: process.env.PLAYWRIGHT_SKIP_BUILD ? 'npm run start -- --hostname localhost --port 34179' : 'npm run build && npm run start -- --hostname localhost --port 34179',
    url: 'http://localhost:34179',
    reuseExistingServer: false,
    env: { TRUSTED_CLIENT_IP_HEADER: 'x-forwarded-for', NIKS_PRIVATE_LETTERS: JSON.stringify(TEST_LETTERS) },
    timeout: 180_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
});
