import { defineConfig } from '@playwright/test'

// Store screenshots from the real game: `npx playwright test -c scripts/store/store.config.ts` (after `npm run build && npm run rooms:build`).
// A local game server with an owner key, so an event can be scheduled for the event screen.
export default defineConfig({
  testDir: '.',
  testMatch: 'shots.spec.ts',
  timeout: 120_000,
  workers: 1,
  use: { launchOptions: { executablePath: process.env.TOUCH_CHROMIUM } },
  webServer: { command: 'npm run rooms:start', cwd: '../..', url: 'http://127.0.0.1:4196/TOUCH/',
    env: { PORT: '4196', TOUCH_DB: ':memory:', TOUCH_ADMIN_KEY: 'store-shots-key' } },
})
