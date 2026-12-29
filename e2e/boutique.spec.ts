import { expect, test } from '@playwright/test'

test('the store shows the rooms in a 3D carousel and the flat tables in a 2D row; Skins keeps its two shelves', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.locator('.lobby-nav [data-tab="store"]').click()
  await page.getByRole('tab', { name: 'Tables', exact: true }).click()
  const store = page.locator('[data-screen]:not([aria-hidden])')
  await expect(store.locator('.tables3d-title')).toHaveText('Premium 3D tables')
  await expect(store.locator('.tables2d-title')).toHaveText('Classic 2D tables')
  const ring = store.locator('.tables3d-ring')
  // The table in focus is the one in use, or the first room; its name, price and shape are under it.
  await expect(ring).toHaveAttribute('data-focus', 'home')
  await expect(store.locator('.tables3d-name')).toHaveText('Home sweet home')
  await expect(store.locator('.tables3d-cond')).toHaveText('Long table')
  await expect(store.locator('.tables3d-dots i.on')).toHaveCount(1)
  // The 3D canvas fades in once everything is on the graphics chip; vertical scroll still starts on it.
  await expect(store.locator('.tables3d-stage.shown canvas')).toHaveCount(1)
  expect(await ring.evaluate(el => getComputedStyle(el).touchAction)).toBe('pan-y')
  // Arrow keys move one table; in English the next table waits on the right.
  await ring.focus()
  await page.keyboard.press('ArrowRight')
  await expect(ring).toHaveAttribute('data-focus', 'club')
  await expect(store.locator('.tables3d-cond')).toHaveText('Round table')
  // A drag moves one table and goes round endlessly; a tap on the side brings that neighbour to the middle.
  // Focusing the ring (a tap or the keys) must not scroll the screen strip sideways.
  expect(Math.round((await ring.boundingBox())!.x)).toBe(0)
  const box = (await ring.boundingBox())!
  const swipe = async (from: number, to: number) => {
    await page.mouse.move(box.x + from, box.y + box.height / 2)
    await page.mouse.down()
    for (let i = 1; i <= 8; i++) await page.mouse.move(box.x + from + (to - from) * i / 8, box.y + box.height / 2)
    await page.waitForTimeout(120)
    await page.mouse.up()
  }
  await swipe(250, 80)
  await expect(ring).toHaveAttribute('data-focus', 'vacation')
  await swipe(80, 250)
  await swipe(80, 250)
  await swipe(80, 250)
  await expect(ring).toHaveAttribute('data-focus', 'velvet')
  await expect(store.locator('.tables3d-pill')).toContainText('2')
  await page.mouse.click(box.x + box.width - 20, box.y + box.height / 2)
  await expect(ring).toHaveAttribute('data-focus', 'home')
  // A tap in the middle opens the table's sheet, with the same 3D table turning; opening it many times keeps one canvas.
  const sheet = page.locator('.model-sheet')
  for (let i = 0; i < 6; i++) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * .7)
    await expect(sheet.locator('.model-table.room .model-3d.shown canvas')).toHaveCount(1)
    expect(await page.locator('canvas').count()).toBe(1)
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(store.locator('.tables3d-stage canvas')).toHaveCount(1)
  }
  // The flat tables: a small sideways row, each opening its sheet with the flat surface.
  const row = store.locator('.tables2d-row')
  await expect(row.locator('li')).toHaveCount(7)
  await expect(row.locator('[data-item="table:royal"] button')).toHaveAttribute('aria-label', 'Royal purple · Win against the Expert computer.')
  await row.locator('[data-item="table:navy"] button').click()
  await expect(sheet.locator('.model-table.flat.still .table-picture.flat .sample-deal')).toBeVisible()
  await page.keyboard.press('Escape')
  expect(await store.locator('.lobby-page').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)

  // Skins keeps its layout with the same two titles.
  await page.locator('.lobby-nav [data-tab="skins"]').click()
  await page.getByRole('tab', { name: 'Tables', exact: true }).click()
  const skins = page.locator('[data-screen]:not([aria-hidden])')
  await expect(skins.locator('h2.sets-heading').filter({ hasText: /tables$/ })).toHaveText(['Premium 3D tables', 'Classic 2D tables'])
  await expect(skins.locator('.table-scene img')).toHaveCount(6)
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
