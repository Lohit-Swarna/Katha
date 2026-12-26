import { defineConfig, devices } from '@playwright/test'

// Set LIVE_URL to run the site checks against the deployed site (the deploy workflow does).
const liveUrl = process.env.LIVE_URL
const local = 'http://localhost:4173/katha/'
// A Chromium you supply (for machines that cannot download Playwright's own).
const executablePath = process.env.PW_CHROMIUM_PATH
const chromium = executablePath ? { launchOptions: { executablePath, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] } } : { launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } }

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { baseURL: liveUrl ?? local, timezoneId: 'Asia/Kolkata', locale: 'hi-IN' },
  ...(liveUrl ? {} : { webServer: { command: 'node scripts/pages-server.ts', url: local, reuseExistingServer: !process.env.CI } }),
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...chromium } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], ...chromium } },
  ],
})
