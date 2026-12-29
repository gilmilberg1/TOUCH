import { test, expect } from '@playwright/test'

const site = 'http://127.0.0.1:4186/TOUCH/'

test("today's rewards: the login reward is claimed once, and missions wait until the server sees them done", async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(site)
  await expect(page.locator('.entry-coins')).toContainText('50')
  const medal = page.getByRole('button', { name: /^Today's rewards · 1 to claim$/ })
  await medal.click()
  await expect(page.locator('#lobby-page-title')).toHaveText('Rewards')
  const sheet = page.locator('.rewards-page')
  await expect(sheet.locator('.today-calendar li')).toHaveCount(7)
  await expect(sheet.locator('.today-calendar li[aria-current="date"]')).toContainText('Day 1')
  await expect(sheet.getByRole('button', { name: 'Play an online game' })).toHaveCount(0)
  await expect(sheet.locator('.today-missions').first().locator('li button')).toHaveText(['Not yet', 'Not yet', 'Not yet'])
  if (process.env.SHOT) { await page.waitForTimeout(1200); await page.screenshot({ path: process.env.SHOT + '/today.png' }) }
  await sheet.getByRole('button', { name: 'Claim 2' }).click()
  await expect(sheet.getByRole('status')).toHaveText('+2')
  // A claimed reward comes in an ivory-sealed TOUCH pack; Skip goes straight to what it holds.
  const pack = page.getByRole('dialog', { name: 'TOUCH pack' })
  await expect(pack).toHaveClass(/seal-ivory/)
  await pack.getByRole('button', { name: 'Skip' }).click()
  await expect(pack.locator('.pack-tile')).toHaveText(['+2Coins'])
  await pack.getByRole('button', { name: 'Continue' }).click()
  await expect(pack).toHaveCount(0)
  // The wallet chip shows the arrival and counts up to the confirmed balance.
  await expect(page.locator('.entry-coins .coins-gain')).toHaveText('+2')
  await expect(sheet.getByRole('button', { name: 'Come back tomorrow' })).toBeDisabled()
  await expect(page.locator('.entry-coins')).toContainText('52')
  await expect(page.locator('.entry-coins')).toHaveAttribute('data-state', 'live')
  await expect(page.getByRole('button', { name: "Today's rewards" })).toBeVisible()
  if (process.env.SHOT) { await page.waitForTimeout(1500); await page.screenshot({ path: process.env.SHOT + '/lobby.png' }) }
})

test('an invitation link: the inviter shares a code, and a new player who opens the link is counted as joined', async ({ browser }) => {
  const contexts = await Promise.all([browser.newContext(), browser.newContext()])
  try {
    const [host, friend] = await Promise.all(contexts.map(c => c.newPage()))
    for (const page of [host, friend]) {
      await page.addInitScript(() => { localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1') })
      await page.setViewportSize({ width: 390, height: 844 })
    }
    await host.goto(site)
    await host.getByRole('button', { name: /^Today's rewards/ }).click()
    const sheet = host.locator('.rewards-page')
    const code = (await sheet.locator('.today-invite code').textContent())!.match(/\?invite=([A-Z2-9]{8})$/)![1]
    await expect(sheet.getByText('Friends joined: 0 · rewarded: 0 of 10')).toBeVisible()
    if (process.env.SHOT) { await sheet.locator('.today-invite').scrollIntoViewIfNeeded(); await host.screenshot({ path: process.env.SHOT + '/invite.png' }) }
    // The friend opens the link: the code leaves the address bar and reaches the server.
    await friend.goto(site + '?invite=' + code)
    await expect.poll(() => friend.evaluate(() => location.search)).toBe('')
    await expect.poll(() => friend.evaluate(() => localStorage.getItem('touch-invited-by'))).toBeNull()
    await host.reload()
    await host.getByRole('button', { name: /^Today's rewards/ }).click()
    await expect(host.getByText('Friends joined: 1 · rewarded: 0 of 10')).toBeVisible()
  } finally { await Promise.all(contexts.map(c => c.close())) }
})
