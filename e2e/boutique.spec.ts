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
