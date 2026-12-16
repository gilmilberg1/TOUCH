import { expect, test } from '@playwright/test'

test('table modes and previews are independent of the equipped surface', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  for (const tab of ['store', 'skins']) {
    await page.locator('.lobby-nav [data-tab="' + tab + '"]').click()
    await expect(page.locator('.sample-deal, .model-sheet')).toHaveCount(0)
    await expect(page.getByRole('tab', { name: 'TOUCH buttons', exact: true })).toBeVisible()
    await page.getByRole('tab', { name: 'Tables', exact: true }).click()
    const grid = page.locator('[data-screen]:not([aria-hidden])').locator('.store-grid, .collection-grid')
    await expect(grid.locator('.flat').first()).toBeVisible()
    await page.getByRole('button', { name: '3D tables' }).click()
    await expect(grid.locator('.flat')).toHaveCount(0)
    await expect(page.locator('.sample-deal, .model-stage')).toHaveCount(0)
    const rooms = grid.locator('.perspective')
    await expect(grid.locator('.color-swatch')).toHaveCount(0)
    // Each 3D miniature is the angled render of its own room's table, loaded in full.
    expect(await rooms.evaluateAll(items => items.length > 0 && items.every(el => el instanceof HTMLImageElement &&
      el.complete && el.naturalWidth > 0 && el.src.includes('/' + el.getAttribute('data-color')!)))).toBe(true)
    const first = await rooms.first().getAttribute('data-color')
    await rooms.first().click()
    // The half sheet shows the table turning on its own sprite sheet, with the page dimmed behind it.
    const sheet = page.locator('.model-sheet')
    const model = sheet.locator('.model-stage .model-table')
    await expect(model).toHaveAttribute('data-color', first!)
    await expect(model).toHaveClass(/ready/)
    await expect(page.locator('[data-screen]:not([aria-hidden]) .lobby-page')).toBeVisible()
    // The arrows and a swipe move along the same category without closing the sheet.
    await sheet.getByRole('button', { name: 'Next' }).click()
    await expect(model).toHaveAttribute('data-color', (await rooms.nth(1).getAttribute('data-color'))!)
    const stage = sheet.locator('.model-stage')
    await stage.dispatchEvent('touchstart', { touches: [{ identifier: 1, clientX: 60, clientY: 120 }] })
    await stage.dispatchEvent('touchend', { changedTouches: [{ identifier: 1, clientX: 180, clientY: 124 }] })
    await expect(model).toHaveAttribute('data-color', first!)
    // Try it on: the player's game on this table for a few seconds; a tap returns to the sheet.
    await sheet.getByRole('button', { name: 'Try it on' }).click()
    const trying = page.getByRole('dialog', { name: 'Try it on' })
    await expect(trying.locator(`.table-picture[data-color="${first}"] .sample-deal`)).toBeVisible()
    await trying.click()
    await expect(trying).toHaveCount(0)
    await expect(sheet).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await page.getByRole('button', { name: '2D tables' }).click()
    await expect(grid.locator('.perspective')).toHaveCount(0)
    expect(await page.locator('[data-screen]:not([aria-hidden]) .lobby-page').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  const filters = page.locator('.collection-filter')
  await filters.getByRole('button', { name: 'Locked' }).click()
  await expect(page.locator('.collection-item.locked').first()).toBeVisible()
  await expect(page.locator('.collection-item:not(.locked)')).toHaveCount(0)
  await filters.getByRole('button', { name: 'Owned' }).click()
  await expect(page.locator('.collection-item.locked')).toHaveCount(0)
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
      // Any tap opens the case; the prizes rise out of it one by one, each with its name and kind under it.
      await page.locator('.pack-screen').click({ position: { x: 195, y: 300 } })
      await expect(page.locator('.pack-tile')).toHaveCount(3)
      await expect(page.locator('.pack-tile.back .prize-side svg').first()).toBeVisible()
      await expect(page.locator('.pack-tile .model-table')).toHaveCount(1)
      await expect(page.locator('.pack-end')).toBeVisible({ timeout: 10_000 })
    } else {
      await expect(page.locator('.pack-hint')).toHaveCount(0)
    }
    await expect(page.locator('.pack-tile strong')).toHaveText(['Sapphire facets', 'Vacation', 'Sapphire'])
    await page.getByRole('button', { name: 'Use set' }).click()
    await expect(page.getByRole('button', { name: 'In use' })).toBeDisabled()
    await page.locator('.pack-continue').click()
    await expect(open).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('touch-preferences-v1')!)))
      .toMatchObject({ tableColor: 'vacation', cardBack: 'sapphirecut', touchSkin: 'sapphire' })
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('touch-wallet-v1')!).coins)).toBe(75)
  })
}

test('category selection glides and follows a reversal in either reading direction', async ({ page }) => {
  await page.goto('/')
  for (const locale of ['en', 'he']) {
    await page.evaluate(lang => localStorage.setItem('touch-language', lang), locale)
    await page.reload()
    await page.locator('.lobby-nav [data-tab=store]').click()
    const nav = page.locator('[data-screen]:not([aria-hidden]) .store-tabs')
    await expect(nav).toHaveCSS('direction', locale === 'he' ? 'rtl' : 'ltr')
    const marker = nav.locator('.store-tabs-line')
    const aligned = () => nav.evaluate(el => {
      const mid = (sel: string) => {
        const rect = el.querySelector(sel)!.getBoundingClientRect()
        return rect.x + rect.width / 2
      }
      return Math.abs(mid('.store-tabs-line') - mid('[aria-selected=true]'))
    })
    await expect.poll(aligned).toBeLessThan(1)
    await nav.locator('[data-tab=chips]').click()
    await expect.poll(() => marker.evaluate(el => el.getAnimations().length)).toBeGreaterThan(0)
    await nav.locator('[data-tab=back]').click()
    await expect.poll(aligned).toBeLessThan(1)
    await page.setViewportSize({ width: locale === 'en' ? 320 : 390, height: 760 })
    await expect.poll(aligned).toBeLessThan(1)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await nav.locator('[data-tab=tables]').click()
    expect(await aligned()).toBeLessThan(1)
    expect(await marker.evaluate(el => el.getAnimations().length)).toBe(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  }
})

test('the daily offer honors set credit and shows the same price at checkout on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 690 })
  await page.clock.setFixedTime(new Date('2026-01-30T10:33:00Z'))
  await page.addInitScript(() => {
    localStorage.setItem('touch-wallet-v1', JSON.stringify({ coins: 2500, owned: ['skin:sapphire'], synced: true }))
  })
  await page.goto('/')
  await page.locator('.lobby-nav [data-tab=store]').click()
  const hero = page.locator('.store-hero')
  await expect(hero).toHaveAttribute('data-item', 'bundle:sapphire')
  await expect(hero.locator('.daily-time')).toHaveText('11:27')
  await expect(hero.locator('.store-was')).toHaveText('1300')
  await expect(hero.locator('.store-price b')).toHaveText('780')
  await expect(page.locator('.store-sets .store-set')).toHaveCount(3)
  expect(await page.locator('[data-screen]:not([aria-hidden]) .store-tabs button > span:last-child').evaluateAll(labels =>
    labels.every(el => el.scrollWidth <= el.clientWidth))).toBe(true)
  await hero.click()
  await expect(page.locator('.store-sheet-price b')).toHaveText('780')
  await expect(page.locator('.store-sheet-items li.owned')).toHaveCount(1)
})
