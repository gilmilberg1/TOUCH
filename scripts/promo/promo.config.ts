import { defineConfig } from '@playwright/test'

/**
 * Captures the promo video scenes from the real production build served by the room server
 * (so "Find a player" and "Play with a friend" work locally), then renders captions and cards.
 * Run from the repository root: npx playwright test -c scripts/promo/promo.config.ts
 * Then compose: node scripts/promo/compose.mjs
 */
export default defineConfig({
  testDir: '.',
  testMatch: 'promo.spec.ts',
  workers: 1,
  timeout: 180_000,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4186/TOUCH/',
    launchOptions: { executablePath: process.env.TOUCH_CHROMIUM, args: ['--autoplay-policy=no-user-gesture-required'] },
  },
  webServer: {
    command: 'npm run build && npm run rooms:build && npm run rooms:start',
    cwd: '../..',
    env: { PORT: '4186', TOUCH_DB: ':memory:' },
    url: 'http://127.0.0.1:4186/TOUCH/',
    reuseExistingServer: true,
    timeout: 240_000,
  },
})
