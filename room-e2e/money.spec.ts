import { expect, test } from '@playwright/test'
import { MONEY_OPEN } from '../src/ui/money'

// The first version is launched free: with the switch off, nothing sold for money shows anywhere.
for (const where of ['website', 'app']) test(`while buying is not open the ${where} shows nothing sold for money`, async ({ page }) => {
  test.skip(MONEY_OPEN, 'buying is open')
  if (where === 'app') await page.addInitScript(() => { (window as unknown as Record<string, unknown>).TouchAndroid = {} })
  await page.goto('/TOUCH/')
  await page.getByRole('navigation').getByRole('button', { name: /Store/ }).click()
  await expect(page.locator('.store-sets')).toBeVisible()
  await expect(page.locator('[data-money], .store-money')).toHaveCount(0)
  await page.getByRole('tab', { name: 'Backs' }).click()
  await expect(page.locator('[data-money]')).toHaveCount(0)
  await page.getByRole('navigation').getByRole('button', { name: /Skins/ }).click()
  await expect(page.locator('.collection [data-item="back:classic"]')).toBeVisible()
  await expect(page.locator('.collection [data-item="back:rubyheart"]')).toHaveCount(0)
})

// The two tests below run again by themselves once MONEY_OPEN is true.

// Items sold for money: on the website they are shown with "Waiting for you in the app" and no price or buy button;
// inside the Android app (or the preview's review view) they carry their shekel prices, and nothing can be bought yet.
test('the website shows the money items with "Waiting for you in the app", no price and no buy button', async ({ page }) => {
  test.skip(!MONEY_OPEN, 'buying is not open yet')
  await page.goto('/TOUCH/#money-store')
  await page.getByRole('navigation').getByRole('button', { name: /Store/ }).click()
  await expect(page.locator('.store-tabs')).toBeVisible()
  for (const id of ['coins_500', 'coins_1200', 'coins_2600', 'set_suitbacks', 'back_rubyheart']) {
    const tile = page.locator(`[data-money="${id}"]`).first()
    await expect(tile).toContainText('Waiting for you in the app')
    await expect(tile).not.toContainText('₪')
  }
  await expect(page.locator('[data-money*="nightpalace"]')).toHaveCount(0)
  if (process.env.SHOT) await page.locator('.store-money').screenshot({ path: process.env.SHOT + '/web-money.png' })
  await page.locator('[data-money="back_rubyheart"] button').click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.locator('.store-sheet-note.app-only')).toHaveText('Waiting for you in the app')
  await expect(sheet.getByRole('button', { name: 'Buying opens soon' })).toHaveCount(0)
  await expect(sheet.locator('.store-sheet-price')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Back to the store' }).click()
  await expect(sheet).toHaveCount(0)
  // The suit backs are still not sold for coins.
  await page.getByRole('tab', { name: 'Backs' }).click()
  await expect(page.locator('.screen-store [data-item="back:rubyheart"]')).toHaveCount(0)
})

test('inside the app: coin packs and suit backs in shekels, and the buy button gives nothing', async ({ page }) => {
  test.skip(!MONEY_OPEN, 'buying is not open yet')
  await page.addInitScript(() => { (window as unknown as Record<string, unknown>).TouchAndroid = {} })
  const buys: string[] = []
  page.on('request', r => { if (r.url().includes('/api/wallet') && r.method() === 'POST' && r.postData()?.includes('rubyheart')) buys.push(r.url()) })
  await page.goto('/TOUCH/')
  await page.getByRole('navigation').getByRole('button', { name: /Store/ }).click()
  for (const [id, price] of [['coins_500', '4.90'], ['coins_1200', '9.90'], ['coins_2600', '19.90'], ['set_suitbacks', '14.90'], ['back_rubyheart', '4.90']])
    await expect(page.locator(`[data-money="${id}"]`).first()).toContainText(price)
  await expect(page.locator('[data-money*="nightpalace"]')).toHaveCount(0)
  await expect(page.locator('.store-money-demo')).toHaveCount(0)
  await page.locator('[data-money="back_rubyheart"] button').click()
  await expect(page.getByRole('button', { name: 'Buying opens soon' })).toBeDisabled()
  expect(buys).toEqual([])
})
