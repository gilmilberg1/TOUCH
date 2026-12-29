import { createHash } from 'node:crypto'
import { test, expect, type Page } from '@playwright/test'

const site = 'http://127.0.0.1:4186/TOUCH/'
const api = 'http://127.0.0.1:4186/api/'
const owner = { Authorization: 'Bearer e2e-owner-key' }

/** A real finger tap through the browser's touch input, which sends its click after pointerup, as a phone does. */
async function tap(page: Page, x: number, y: number) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await page.waitForTimeout(60)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

test('on a phone, a tap on a 3D table opens its sheet and it stays open; buy, confirm, and the table is owned', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1') })
  await page.goto(site)
  await expect(page.locator('.entry-coins')).toContainText('50')
  const token = await page.evaluate(() => localStorage.getItem('touch-match-token'))
  const digest = createHash('sha256').update(token!).digest('hex')
  await page.request.post(api + 'admin/players/' + digest + '/coins', { headers: owner, data: { delta: 2000, reason: 'E2E table' } })
  await page.reload()
  await expect(page.locator('.entry-coins')).toContainText('2,050')

  await page.locator('.lobby-nav [data-tab="store"]').click()
  await page.getByRole('tab', { name: 'Tables' }).click()
  const ring = page.locator('.tables3d-ring')
  await expect(ring).toHaveAttribute('data-focus', 'home')
  await page.waitForTimeout(700) // the screen strip finishes sliding
  const box = (await ring.boundingBox())!
  const sheet = page.getByRole('dialog', { name: 'Home sweet home' })

  // Taps at several heights on the middle table: each opens the sheet, and it is still open a second later.
  for (const h of [.3, .5, .7]) {
    await tap(page, box.x + box.width / 2, box.y + box.height * h)
    await expect(sheet).toBeVisible()
    await page.waitForTimeout(1000)
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: 'Back to the store' }).click()
    await expect(sheet).toHaveCount(0)
  }
  // A tap on a neighbour only brings it to the middle.
  await tap(page, box.x + box.width * .9, box.y + box.height * .5)
  await expect(ring).not.toHaveAttribute('data-focus', 'home')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await tap(page, box.x + box.width * .1, box.y + box.height * .5)
  await expect(ring).toHaveAttribute('data-focus', 'home')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // The gold price under the table opens the same sheet, with the same confirmation.
  const pill = page.locator('.tables3d-info .tables3d-pill')
  const p = (await pill.boundingBox())!
  await tap(page, p.x + p.width / 2, p.y + p.height / 2)
  await expect(sheet).toBeVisible()
  await page.waitForTimeout(1000)
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: /^Buy for/ }).click()
  await sheet.getByRole('button', { name: 'Confirm purchase' }).click()
  const pack = page.getByRole('dialog', { name: 'TOUCH pack' })
  await pack.getByRole('button', { name: 'Skip' }).click()
  await pack.getByRole('button', { name: 'Continue' }).click()
  await expect(page.locator('.entry-coins')).toContainText('1,150')
  await expect(pill).toHaveText('You own this')
  // The state pill opens the sheet too, where the owned table can be put to use.
  const o = (await pill.boundingBox())!
  await tap(page, o.x + o.width / 2, o.y + o.height / 2)
  await expect(sheet.getByRole('button', { name: 'Use it' })).toBeVisible()
})
