import { test, expect } from '@playwright/test'

const site = 'http://127.0.0.1:4186/TOUCH/'

test("today's rewards: the login reward is claimed once, and missions wait until the server sees them done", async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(site)
  await expect(page.locator('.entry-coins')).toContainText('50')
  const medal = page.getByRole('button', { name: /^Today's rewards · 1 to claim$/ })
  await medal.click()
  const sheet = page.getByRole('dialog', { name: "Today's rewards" })
  await expect(sheet.locator('.today-calendar li')).toHaveCount(7)
  await expect(sheet.locator('.today-calendar li[aria-current="date"]')).toContainText('Day 1')
  await expect(sheet.getByRole('button', { name: 'Play an online game' })).toHaveCount(0)
  await expect(sheet.locator('.today-missions li button')).toHaveText(['Not yet', 'Not yet', 'Not yet'])
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/today.png' })
  await sheet.getByRole('button', { name: 'Claim 2' }).click()
  await expect(sheet.getByRole('status')).toHaveText('+2')
  await expect(sheet.getByRole('button', { name: 'Come back tomorrow' })).toBeDisabled()
  await sheet.getByRole('button', { name: 'Close dialog' }).click()
  await expect(page.locator('.entry-coins')).toContainText('52')
  await expect(page.getByRole('button', { name: "Today's rewards" })).toBeVisible()
  if (process.env.SHOT) { await page.waitForTimeout(1500); await page.screenshot({ path: process.env.SHOT + '/lobby.png' }) }
})
