// Fallback config - merge into your existing playwright.config.js if you already have one.
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3, // the demo site gets flaky under heavy parallel load
  retries: 1,
  reporter: [['html', { open: 'never' }], ['list']],
  use: {
    baseURL: process.env.BASE_URL || 'https://automationexercise.com',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', testDir: './tests/desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', testDir: './tests/desktop', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testDir: './tests/desktop', use: { ...devices['Desktop Safari'] } },
    // Mobile layouts differ; run only the specs that are layout-agnostic.
    { name: 'mobile-chrome', testDir: './tests/desktop', testMatch: /(login|cart)\.spec\.js/, use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', testDir: './tests/desktop', testMatch: /(login|cart)\.spec\.js/, use: { ...devices['iPhone 14'] } },
  ],
});
