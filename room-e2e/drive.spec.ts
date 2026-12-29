import { test, expect, type Page } from '@playwright/test'

const site = 'http://127.0.0.1:4186/TOUCH/'

/** Reports a finished game against the computer straight to the server, as the game does after a round. */
async function computerGame(page: Page, result: 'win' | 'loss', n: number) {
  await page.evaluate(async ([result, n]) => {
    const token = localStorage.getItem('touch-match-token')!
    const res = await fetch('/api/wallet/earn', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: Number(n).toString(16).padStart(16, '0'), level: 'normal', result, ms: 60_000 }) })
    if (!res.ok) throw new Error('earn failed ' + res.status)
  }, [result, n] as const)
}

test('store review 2: missions and the weekly goal count games against the computer; the first win gives a wave back', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(site)
  await expect(page.locator('.entry-coins')).toContainText('50')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('touch-match-token'))).not.toBeNull()
  // No gift before a win.
  await expect(page.getByRole('dialog', { name: 'Choose a card back as a gift' })).toHaveCount(0)

  await computerGame(page, 'win', 1)
  await page.reload()
  const gift = page.getByRole('dialog', { name: 'Choose a card back as a gift' })
  await expect(gift).toBeVisible()
  await expect(gift.getByRole('radio')).toHaveCount(5)
  await expect(gift.getByRole('radio', { name: 'Blue silk' })).toHaveAttribute('aria-checked', 'true')
  await gift.getByRole('radio', { name: 'Mother of pearl' }).click()
  await expect(gift.getByRole('radio', { name: 'Mother of pearl' })).toHaveAttribute('aria-checked', 'true')
  if (process.env.SHOT) { await page.waitForTimeout(900); await page.screenshot({ path: process.env.SHOT + '/gift.png' }) }
  await gift.getByRole('button', { name: 'Take this back' }).click()
  const pack = page.getByRole('dialog', { name: 'TOUCH pack' })
  await expect(pack).toHaveClass(/seal-ivory/)
  await pack.getByRole('button', { name: 'Skip' }).click()
  await expect(pack.locator('.pack-tile')).toContainText(['Mother of pearl'])
  await pack.getByRole('button', { name: 'Continue' }).click()
  await page.reload()
  await expect(page.locator('.entry-coins')).toHaveAttribute('data-state', 'live')
  await expect(gift).toHaveCount(0)

  // Rewards: both games' missions are done (a win against the Normal computer counts), and 1 day of the week is played.
  await page.getByRole('button', { name: /^Today's rewards/ }).click()
  const rewards = page.locator('.rewards-page')
  const missions = rewards.locator('.today-missions').first()
  await expect(missions.getByText('Play a game, online or against the computer')).toBeVisible()
  await expect(missions.locator('li button')).toHaveText(['Not yet', 'Claim', 'Claim'])
  const week = rewards.getByRole('group', { name: 'Weekly goal' })
  await expect(week.locator('.week-days li.got')).toHaveCount(1)
  await expect(week.locator('li')).toContainText(['Play on 3 days this week', 'Play on 5 days this week'])
  await expect(week.getByRole('button', { name: 'Not yet' })).toHaveCount(2)
  if (process.env.SHOT) { await week.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await page.screenshot({ path: process.env.SHOT + '/week.png' }) }
})

test('my goal: marked in the store, shown on the Play screen and first in the store', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(site)
  await expect(page.locator('.entry-coins')).toContainText('50')
  await page.getByRole('button', { name: 'Store' }).click()
  await page.getByRole('tab', { name: 'Backs' }).click()
  await page.locator('.store-panel').getByRole('button', { name: /^Brass arcs/ }).first().click()
  const sheet = page.getByRole('dialog', { name: 'Brass arcs' })
  await sheet.getByRole('button', { name: '☆ Set as my goal' }).click()
  await expect(sheet.getByRole('button', { name: '★ My goal' })).toHaveAttribute('aria-pressed', 'true')
  await sheet.getByRole('button', { name: 'Back to the store' }).click()
  await page.getByRole('tab', { name: 'Deals' }).click()
  const storeGoal = page.locator('.store-goal')
  await expect(storeGoal).toContainText('My goal')
  await expect(storeGoal).toContainText('150 more coins for Brass arcs')
  // The goal comes before the offer of the day.
  const order = await page.locator('.screen-store .store-panel > *').evaluateAll(els => els.map(e => e.className).slice(0, 2).join(' | '))
  expect(order).toMatch(/^goal-line store-goal \| /)
  await page.getByRole('button', { name: 'Play' }).click()
  const playGoal = page.locator('.entry-goal')
  await expect(playGoal).toContainText('150 more coins for Brass arcs')
  if (process.env.SHOT) { await page.waitForTimeout(600); await page.screenshot({ path: process.env.SHOT + '/goal.png' }) }
  // A tap opens the item in the store.
  await playGoal.click()
  await expect(page.getByRole('dialog', { name: 'Brass arcs' })).toBeVisible()
})
