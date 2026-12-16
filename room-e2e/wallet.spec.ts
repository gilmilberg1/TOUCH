import { createHash } from 'node:crypto'
import { test, expect } from '@playwright/test'
import { dailyOffer } from '../src/ui/shopItems'

// The server with an owner key, so the owner can give coins.
const site = 'http://127.0.0.1:4186/TOUCH/'
const api = 'http://127.0.0.1:4186/api/'
const owner = { Authorization: 'Bearer e2e-owner-key' }

test('the wallet opens with welcome coins, skins show what is short, and a bought back is confirmed and equipped', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(site)
  const chip = page.locator('.entry-coins')
  await expect(chip).toContainText('50')
  await chip.click()
  // The wallet: the balance, how to earn, and a way to the skins.
  const wallet = page.getByRole('dialog', { name: 'Wallet' })
  await expect(wallet.getByTestId('wallet-coins')).toHaveText('50')
  await expect(wallet.locator('.shop-earn-list li').first()).toBeVisible()
  // One coin only: no Champion or Ace balances.
  await expect(wallet.getByTestId('wallet-champion')).toHaveCount(0)
  await wallet.getByRole('button', { name: 'Browse skins' }).click()
  await expect(wallet).toHaveCount(0)
  await expect(page.locator('.lobby-nav [aria-current="page"]')).toHaveAttribute('data-tab', 'skins')
  const backs = () => page.locator('.skins-categories [data-category="back"]').click()
  await backs()
  await page.locator('[data-item="back:silk"] button').click()
  const detail = page.getByRole('dialog', { name: 'Blue silk' })
  await expect(detail.getByRole('button', { name: '250 more coins needed' })).toBeDisabled()
  await detail.getByRole('button', { name: 'Close' }).click()

  // An achievement pays its coins once, through the server.
  const token = await page.evaluate(() => localStorage.getItem('touch-match-token'))
  const earn = () => page.request.post(api + 'wallet/earn', { headers: { Authorization: 'Bearer ' + token }, data: { achievement: 'expert-win' } })
  expect((await (await earn()).json()).added).toBe(25)
  expect((await (await earn()).json()).added).toBe(0)
  // Coins are slow to earn: the owner gives the rest, with a reason, from the admin.
  const digest = createHash('sha256').update(token!).digest('hex')
  const grant = await page.request.post(api + 'admin/players/' + digest + '/coins', { headers: owner, data: { delta: 300, reason: 'E2E prize' } })
  expect(await grant.json()).toEqual({ coins: 375, moved: 300 })

  await page.reload()
  await expect(chip).toContainText('375')
  await page.locator('.lobby-nav [data-tab="skins"]').click()
  await backs()
  await page.locator('[data-item="back:silk"] button').click()
  // Buying asks once more before spending.
  await detail.getByRole('button', { name: /Buy for/ }).click()
  await expect(detail).toContainText('Spend 300 coins on Blue silk?')
  await detail.getByRole('button', { name: 'Cancel' }).click()
  await expect(chip).toContainText('375')
  await detail.getByRole('button', { name: /Buy for/ }).click()
  await detail.getByRole('button', { name: 'Confirm purchase' }).click()
  // The server confirmed it: a gold-sealed TOUCH pack opens; the end screen holds the back, ready to use.
  const pack = page.getByRole('dialog', { name: 'TOUCH pack' })
  await expect(pack).toHaveClass(/seal-gold/)
  await pack.getByRole('button', { name: 'Skip' }).click()
  await expect(pack.locator('.pack-tile strong')).toHaveText(['Blue silk'])
  await pack.getByRole('button', { name: 'Continue' }).click()
  await expect(pack).toHaveCount(0)
  await expect(detail.getByRole('status')).toHaveText('It is yours!')
  await detail.getByRole('button', { name: 'Equip' }).click()
  await expect(chip).toContainText('75')
  await expect(page.locator('[data-item="back:silk"]')).toHaveClass(/equipped/)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('touch-preferences-v1')!).cardBack)).toBe('silk')
  // The wood table is still locked, with its price and what is missing.
  await page.locator('.skins-categories [data-category="table2d"]').click()
  await expect(page.locator('[data-item="table:wood"]')).toHaveClass(/locked/)
  await page.locator('[data-item="table:wood"] button').click()
  const wood = page.getByRole('dialog', { name: 'Wood' })
  // The wood table costs 600, or 480 on a day it is the offer of the day.
  const woodPrice = dailyOffer() === 'table:wood' ? 480 : 600
  await expect(wood.locator('.shop-price b')).toHaveText(String(woodPrice))
  await expect(wood.getByRole('button', { name: `${woodPrice - 75} more coins needed` })).toBeDisabled()

  // The owner's player card shows the balance, the item and the gift.
  const card = await (await page.request.get(api + 'admin/players/' + digest, { headers: owner })).json()
  expect(card.wallet).toMatchObject({ coins: 75, owned: [{ item: 'back:silk', how: 'bought' }] })
  expect(card.wallet.recent.map((e: { reason: string }) => e.reason)).toEqual(['buy', 'grant', 'achievement', 'welcome'])

  // The store: category buttons, owned items marked, and a set priced below its items, for what is still missing.
  await wood.getByRole('button', { name: 'Close' }).click()
  await page.locator('.lobby-nav [data-tab="store"]').click()
  await expect(page.getByRole('tab')).toHaveText(['Deals', 'Card backs', 'Card faces', 'Tables', 'Chips'])
  await page.getByRole('tab', { name: 'Card backs' }).click()
  await expect(page.locator('.store-grid [data-item="back:silk"]')).toContainText('You own this')
  await page.getByRole('tab', { name: 'Deals' }).click()
  await expect(page.locator('.store-set').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('the wallet chip: a 44px target, the saved balance dimmed while offline, long balances kept short', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1')
    localStorage.setItem('touch-wallet-v1', JSON.stringify({ coins: 1234567, champion: 0, ace: 0, owned: [], recent: [], computerToday: 0, day: '2000-01-01', synced: true, kept: [] }))
  })
  await page.route(/\/api\/wallet/, route => route.abort())
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  const chip = page.locator('.entry-coins')
  await expect(chip).toHaveAttribute('data-state', 'saved')
  await expect(chip.locator('small')).toHaveText('1.2M')
  await expect(chip).toHaveAttribute('aria-label', /1234567 coins · saved balance, offline/)
  const box = (await chip.boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(44)
  expect(box.height).toBeGreaterThanOrEqual(44)
  const mark = (await chip.locator('.wallet-mark').boundingBox())!
  expect([Math.round(mark.width), Math.round(mark.height)]).toEqual([34, 27])
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/wallet-chip.png', clip: { x: 0, y: 0, width: 360, height: 90 } })
})
