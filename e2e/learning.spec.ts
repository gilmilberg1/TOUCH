import { expect, test } from '@playwright/test'

test('first visit can resume a lesson, skip, then replay from Learn', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start guided play' }).click()
  // The menu lists the stages; the one that was open comes back after a reload.
  await page.locator('.table-menu').click()
  await page.locator('.learn-stages button').nth(3).click()
  await expect(page.locator('.learn-progress i').nth(3)).toHaveClass('now')
  await page.reload()
  await page.getByRole('button', { name: 'Resume lesson' }).click()
  await expect(page.locator('.learn-progress i').nth(3)).toHaveClass('now')
  await page.locator('.table-leave').click()
  await page.reload()
  await expect(page.locator('.learn-welcome')).toHaveCount(0)
  await page.locator('.entry-learn').click()
  await expect(page.locator('.learn-progress i').first()).toHaveClass('now')
})

test('the player moves between the stages with Previous, Next and the dots, also in the middle of a demonstration', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('touch-lessons-v1', 'lesson:The center'))
  await page.goto('/')
  await page.getByRole('button', { name: 'Resume lesson' }).click()
  const dots = page.locator('.learn-progress i')
  await expect(dots.nth(1)).toHaveClass('now')
  // The explanation waits for a tap; then the golden touch takes the card.
  await expect(page.locator('.learn-next')).toBeVisible()
  await page.waitForTimeout(400)
  await page.mouse.click(5, 300)
  // The card is in the air: the stage changes, and neither the card nor the light stays behind.
  await expect(page.locator('.ghost > *')).not.toHaveCount(0, { timeout: 8000 })
  await page.locator('.learn-nav [data-go="next"]').click()
  await expect(dots.nth(2)).toHaveClass('now')
  await expect(page.locator('.ghost > *')).toHaveCount(0)
  await page.locator('.learn-nav [data-go="back"]').click()
  await page.locator('.learn-nav [data-go="back"]').click()
  await expect(dots.nth(0)).toHaveClass('now')
  await expect(page.locator('.learn-nav [data-go="back"]')).toBeDisabled()
  await dots.nth(7).click()
  await expect(dots.nth(7)).toHaveClass('now')
})

test('Hebrew skip persists and an invite bypasses first visit', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('touch-language', 'he'))
  await page.goto('/')
  await page.locator('.welcome-skip').click()
  await page.reload()
  await expect(page.locator('.entry-learn')).toBeVisible()
  await expect(page.locator('.learn-welcome')).toHaveCount(0)
  await page.evaluate(() => localStorage.clear())
  await page.goto('/?invite=ABCDEFGH')
  await expect(page.locator('.entry-learn')).toBeVisible()
  await expect(page.locator('.learn-welcome')).toHaveCount(0)
})
