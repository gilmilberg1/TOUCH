import { expect, test, type Page } from '@playwright/test'

const openTables = async (page: Page, language: 'he' | 'en') => {
  await page.addInitScript(l => localStorage.setItem('touch-language', l), language)
  await page.goto('/')
  await page.locator('.lobby-nav [data-tab="store"]').click()
  await page.getByRole('tab', { name: language === 'he' ? 'שולחנות' : 'Tables', exact: true }).click()
  return page.locator('[data-screen]:not([aria-hidden]) .tables3d-ring')
}

test.describe('on a phone with touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('a finger swipe moves one table in Hebrew, right to left; a vertical drag on the carousel scrolls the page', async ({ page }) => {
    const ring = await openTables(page, 'he')
    await expect(ring.locator('.tables3d-stage.shown canvas')).toHaveCount(1)
    await expect(ring).toHaveAttribute('data-focus', 'home')
    const cdp = await page.context().newCDPSession(page)
    const box = (await ring.boundingBox())!
    const touch = async (from: [number, number], to: [number, number]) => {
      const at = (k: number) => [{ x: box.x + from[0] + (to[0] - from[0]) * k, y: box.y + from[1] + (to[1] - from[1]) * k }]
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) })
      for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / 10) }); await page.waitForTimeout(16) }
      await page.waitForTimeout(120)
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    // In Hebrew the next table waits on the left: a swipe to the right brings it in.
    await touch([80, 150], [280, 150])
    await expect(ring).toHaveAttribute('data-focus', 'club')
    await expect(page.locator('.tables3d-name')).toHaveText('חדר המועדון')
    await expect(page.locator('.tables3d-cond')).toHaveText('שולחן עגול')
    // Past the start, endlessly.
    await touch([280, 150], [80, 150])
    await touch([280, 150], [80, 150])
    await expect(ring).toHaveAttribute('data-focus', 'velvet')
    // The page still scrolls when the finger moves up on the carousel.
    const scroller = page.locator('[data-screen]:not([aria-hidden]) .lobby-page')
    const before = await scroller.evaluate(el => el.scrollTop)
    await touch([195, 230], [195, 30])
    await expect.poll(() => scroller.evaluate(el => el.scrollTop)).toBeGreaterThan(before + 40)
    await expect(ring).toHaveAttribute('data-focus', 'velvet')
  })
})

test('without WebGL the carousel and the sheet show the still picture of the table', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return /webgl/.test(kind) ? null : (get as (...a: unknown[]) => RenderingContext | null).call(this, kind, ...rest)
    } as typeof get
  })
  await page.setViewportSize({ width: 360, height: 800 })
  const ring = await openTables(page, 'en')
  await expect(ring.locator('.tables3d-flat img.table-model[data-color="home"]')).toBeVisible()
  await ring.focus()
  await page.keyboard.press('ArrowRight')
  await expect(ring.locator('.tables3d-flat img.table-model[data-color="club"]')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.locator('.model-sheet .model-3d img.table-model[data-color="club"]')).toBeVisible()
  expect(await page.locator('canvas').count()).toBe(0)
})

test('reduced motion: the tables stand still and a swipe lands at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 360, height: 800 })
  const ring = await openTables(page, 'en')
  await expect(ring.locator('.tables3d-stage.shown canvas')).toHaveCount(1)
  const pixels = () => ring.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL().length)
  const first = await pixels()
  await page.waitForTimeout(600)
  expect(await pixels()).toBe(first)
  await ring.focus()
  await page.keyboard.press('ArrowRight')
  await expect(ring).toHaveAttribute('data-focus', 'club')
})

test('frame time while the tables turn, with the processor slowed four times', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const ring = await openTables(page, 'en')
  await expect(ring.locator('.tables3d-stage.shown canvas')).toHaveCount(1)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const gaps = await page.evaluate(() => new Promise<number[]>(done => {
    const out: number[] = []
    let last = performance.now()
    const tick = (t: number) => { out.push(t - last); last = t; if (out.length < 120) requestAnimationFrame(tick); else done(out) }
    requestAnimationFrame(tick)
  }))
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  gaps.sort((a, b) => a - b)
  const median = gaps[60], p95 = gaps[114]
  info.annotations.push({ type: 'frames', description: `median ${median.toFixed(1)} ms, 95th ${p95.toFixed(1)} ms` })
  console.log(`FRAMES median ${median.toFixed(1)} ms, 95th ${p95.toFixed(1)} ms`)
  expect(median).toBeLessThan(200)
})
