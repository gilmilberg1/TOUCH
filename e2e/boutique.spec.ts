import { expect, test } from '@playwright/test'

test('table modes and previews are independent of the equipped surface', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  for (const tab of ['store', 'skins']) {
    await page.locator('.lobby-nav [data-tab="' + tab + '"]').click()
    await page.getByRole('tab', { name: 'Tables', exact: true }).click()
    const gallery = page.locator('.table-gallery')
    await expect(gallery.locator('.table-stage .flat')).toBeVisible()
    await gallery.getByRole('button', { name: '3D tables' }).click()
    await expect(gallery.locator('.table-stage .perspective')).toBeVisible()
    await expect(gallery.locator('.table-strip .flat')).toHaveCount(0)
    await gallery.getByRole('button', { name: 'Next' }).click()
    await gallery.getByRole('button', { name: 'Full preview' }).click()
    await expect(page.getByRole('dialog').locator('.table-picture')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await gallery.getByRole('button', { name: '2D tables' }).click()
    await expect(gallery.locator('.table-strip .perspective')).toHaveCount(0)
    expect(await page.locator('.lobby-page').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  await expect(page.locator('.collection-item.equipped')).toHaveAttribute('data-item', 'table:emerald')
})

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test('a confirmed set can be opened and equipped with motion ' + reducedMotion, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.addInitScript(() => {
      const items = ['back:sapphirecut','table:vacation','skin:sapphire']
      localStorage.setItem('touch-wallet-v1', JSON.stringify({ coins: 75, owned: items, synced: true }))
      localStorage.setItem('touch-packs-v1', JSON.stringify([{ id: 'demo', items, seal: 'gold', at: Date.now() }]))
    })
    await page.goto('/')
    await page.locator('.entry-rewards').click()
    const open = page.locator('.rewards-packs button')
    await open.click()
    if (reducedMotion === 'no-preference') {
      await page.locator('.pack-later').click()
      await expect(page.locator('.pack-screen')).toHaveCount(0)
      await open.click()
      await page.locator('.case-open').click()
      await expect(page.locator('.pack-prize')).toHaveCount(3)
    } else {
      await expect(page.locator('.case-open')).toHaveCount(0)
    }
    await expect(page.locator('.pack-tile')).toHaveCount(3)
    await page.getByRole('button', { name: 'Use set' }).click()
    await expect(page.locator('.pack-tile .pack-use:disabled')).toHaveCount(3)
    await page.locator('.pack-continue').click()
    await expect(open).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('touch-preferences-v1')!)))
      .toMatchObject({ tableColor: 'vacation', cardBack: 'sapphirecut', touchSkin: 'sapphire' })
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('touch-wallet-v1')!).coins)).toBe(75)
  })
}
