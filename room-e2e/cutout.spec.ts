import { test, expect } from '@playwright/test'

// The Android app hands the camera cutout to the page as --app-inset-top (TableActivity); 34px is a common phone.
test.use({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true })

test('in the app with a camera cutout: the table fits the screen, the store bar clears the cutout, the Google button is whole', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => { (window as unknown as { TouchAndroid: object }).TouchAndroid = {}
    localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1')
    document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--app-inset-top', '34px')) })
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible()
  const height = () => page.evaluate(() => ({ screen: innerHeight, page: document.documentElement.scrollHeight }))

  // The Store's own top bar sits below the cutout, as the lobby's does.
  await page.locator('.lobby-nav [data-tab="store"]').click()
  await page.waitForTimeout(800)
  const bar = page.locator('.entry-topbar')
  expect(await bar.evaluate(el => parseFloat(getComputedStyle(el).paddingTop))).toBeGreaterThanOrEqual(34)
  await page.locator('.lobby-nav [data-tab="play"]').click()
  await page.waitForTimeout(600)

  // Settings › Account: "Continue with Google" is a whole button, not a thin strip.
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /Account/ }).click()
  expect((await page.getByRole('button', { name: 'Continue with Google' }).boundingBox())!.height).toBeGreaterThanOrEqual(44)

  // A game against the computer in portrait: no scrolling, and the TOUCH button is whole on screen.
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  await page.getByRole('button', { name: 'Play against the computer' }).click()
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.waitForTimeout(2000)
  const h = await height()
  expect(h.page).toBeLessThanOrEqual(h.screen)
  const call = (await page.getByRole('button', { name: /TOUCH/ }).last().boundingBox())!
  expect(call.y + call.height).toBeLessThanOrEqual(h.screen)
})
