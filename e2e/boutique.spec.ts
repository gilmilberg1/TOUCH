import { expect, test } from '@playwright/test'

test('tables in two shelves, rooms and from above, with real-view tiles and previews', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  for (const tab of ['store', 'skins']) {
    await page.locator('.lobby-nav [data-tab="' + tab + '"]').click()
    await expect(page.locator('.model-sheet')).toHaveCount(0)
    await expect(page.getByRole('tab', { name: 'TOUCH buttons', exact: true })).toBeVisible()
    await page.getByRole('tab', { name: 'Tables', exact: true }).click()
    const screen = page.locator('[data-screen]:not([aria-hidden])')
    // No 2D/3D switch any more: one screen with the Rooms shelf, then From above.
    await expect(page.getByRole('button', { name: '3D tables' })).toHaveCount(0)
    await expect(screen.locator('h2.sets-heading').filter({ hasText: /^(Rooms|From above)$/ })).toHaveText(['Rooms', 'From above'])
    const rooms = screen.locator('.table-scene img')
    await expect(rooms).toHaveCount(6)
    // Each room tile is a crop of the room the game is played in, loaded in full.
    expect(await rooms.evaluateAll(items => items.every(el => el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0
      && el.src.includes('/' + el.parentElement!.getAttribute('data-color')! + '-table')))).toBe(true)
    // A flat table shows its surface from above with a deal on it.
    await expect(screen.locator('.table-picture.flat .sample-deal').first()).toBeVisible()
    const first = await screen.locator('.table-scene').first().getAttribute('data-color')
    await screen.locator('.table-scene').first().click()
    // A room's sheet shows its table turning, with the page dimmed behind it.
    const sheet = page.locator('.model-sheet')
    const model = sheet.locator('.model-stage .model-table')
    await expect(model).toHaveAttribute('data-color', first!)
    await expect(model).toHaveClass(/ready/)
    await expect(screen.locator('.lobby-page')).toBeVisible()
    // The arrows and a swipe move along the shelves in order without closing the sheet.
    await sheet.getByRole('button', { name: 'Next' }).click()
    await expect(model).toHaveAttribute('data-color', (await screen.locator('.table-scene').nth(1).getAttribute('data-color'))!)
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
    // A flat table's sheet shows the flat surface, not a turning table.
    await screen.locator('[data-item="table:navy"] button').click()
    await expect(sheet.locator('.model-table.flat.still .table-picture.flat .sample-deal')).toBeVisible()
    await expect(sheet.locator('.model-turn')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    expect(await screen.locator('.lobby-page').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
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
  await page.clock.setFixedTime(new Date('2026-01-11T10:33:00Z'))
  await page.addInitScript(() => {
    localStorage.setItem('touch-wallet-v1', JSON.stringify({ coins: 2500, owned: ['skin:leather'], synced: true }))
  })
  await page.goto('/')
  await page.locator('.lobby-nav [data-tab=store]').click()
  const hero = page.locator('.store-hero')
  await expect(hero).toHaveAttribute('data-item', 'bundle:mahogany')
  await expect(hero.locator('.daily-time')).toHaveText('11:27')
  await expect(hero.locator('.store-was')).toHaveText('500')
  await expect(hero.locator('.store-price b')).toHaveText('300')
  await expect(page.locator('.store-sets .store-set')).toHaveCount(3)
  expect(await page.locator('[data-screen]:not([aria-hidden]) .store-tabs button > span:last-child').evaluateAll(labels =>
    labels.every(el => el.scrollWidth <= el.clientWidth))).toBe(true)
  await hero.click()
  await expect(page.locator('.store-sheet-price b')).toHaveText('300')
  await expect(page.locator('.store-sheet-items li.owned')).toHaveCount(1)
})
