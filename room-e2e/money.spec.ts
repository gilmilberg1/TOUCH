import { expect, test } from '@playwright/test'

// Items sold for money appear only inside the Android app (or the preview's review view), and nothing can be bought yet.
test('the website shows no items for money, and the suit backs are not sold for coins', async ({ page }) => {
  await page.goto('/TOUCH/#money-store')
  await page.getByRole('navigation').getByRole('button', { name: /Store/ }).click()
  await expect(page.locator('.store-tabs')).toBeVisible()
  await expect(page.locator('[data-money]')).toHaveCount(0)
  await page.getByRole('tab', { name: 'Backs' }).click()
  await expect(page.locator('[data-item="back:rubyheart"]')).toHaveCount(0)
})

test('inside the app: coin packs and suit backs in shekels, and the buy button gives nothing', async ({ page }) => {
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
