import { createHash } from 'node:crypto'
import { test, expect } from '@playwright/test'

// The server with an owner key, so the owner can give coins.
const site = 'http://127.0.0.1:4186/TOUCH/'
const api = 'http://127.0.0.1:4186/api/'
const owner = { Authorization: 'Bearer e2e-owner-key' }

test('the wallet opens with welcome coins, an item short of coins says so, and a bought back is put to use', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(site)
  const chip = page.locator('.entry-coins')
  await expect(chip).toContainText('50')
  await chip.click()
  const shop = page.getByRole('dialog', { name: 'Shop' })
  await expect(shop.getByTestId('wallet-coins')).toHaveText('50')
  await shop.locator('[data-item="back:silk"] button').click()
  const detail = page.getByRole('dialog', { name: 'Blue silk' })
  await expect(detail.getByRole('button', { name: '250 more coins needed' })).toBeDisabled()
  await detail.getByRole('button', { name: 'Back' }).click()

  // An achievement pays its coins once, through the server.
  const token = await page.evaluate(() => localStorage.getItem('touch-match-token'))
  const earn = () => page.request.post(api + 'wallet/earn', { headers: { Authorization: 'Bearer ' + token }, data: { achievement: 'expert-win' } })
  expect((await (await earn()).json()).added).toBe(25)
  expect((await (await earn()).json()).added).toBe(0)
  // Coins are slow to earn: the owner gives the rest, with a reason, from the admin.
  const digest = createHash('sha256').update(token!).digest('hex')
  const grant = await page.request.post(api + 'admin/players/' + digest + '/coins', { headers: owner, data: { delta: 300, reason: 'E2E prize' } })
  expect(await grant.json()).toEqual({ coins: 375, moved: 300 })

  await shop.getByRole('button', { name: 'Close dialog' }).click()
  await page.reload()
  await expect(chip).toContainText('375')
  await chip.click()
  await shop.locator('[data-item="back:silk"] button').click()
  await detail.getByRole('button', { name: /Buy for/ }).click()
  await expect(detail.getByRole('status')).toHaveText('It is yours!')
  await detail.getByRole('button', { name: 'Use now' }).click()
  await expect(shop.getByTestId('wallet-coins')).toHaveText('75')
  await expect(shop.locator('[data-item="back:silk"]')).toHaveClass(/current/)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('touch-preferences-v1')!).cardBack)).toBe('silk')
  // Owned now: the settings swatch is open, and the wood table is still locked with its price.
  await shop.getByRole('button', { name: 'Close dialog' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /Table & cards/ }).click()
  await expect(page.locator('[data-back="silk"]')).not.toHaveClass(/locked/)
  await page.locator('[data-color="wood"]').click()
  await expect(page.getByRole('button', { name: /Buy · 600/ })).toBeVisible()

  // The owner's player card shows the balance, the item and the gift.
  const card = await (await page.request.get(api + 'admin/players/' + digest, { headers: owner })).json()
  expect(card.wallet).toMatchObject({ coins: 75, owned: [{ item: 'back:silk', how: 'bought' }] })
  expect(card.wallet.recent.map((e: { reason: string }) => e.reason)).toEqual(['buy', 'grant', 'achievement', 'welcome'])
})
