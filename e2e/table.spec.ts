import { expect, test, type Page } from '@playwright/test'
import type { Request as TableRequest } from '../src/ui/session'
import { mkdir } from 'node:fs/promises'
import { createGame, type GameState } from '../src/engine'
import { fixture, personal, routeBoard } from '../tests/fixtures'

async function open(page: Page, state?: GameState) {
  // Replace only the test page's bootstrap. Production has no scenario selector.
  if (state)
    await page.route(/\/src\/main\.tsx(?:\?.*)?$/, (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `
    import React from "/node_modules/.vite/deps/react.js";
    import ReactDOM from "/node_modules/.vite/deps/react-dom_client.js";
    import {App} from "/src/ui/App.tsx";
    ReactDOM.createRoot(document.getElementById("root")).render(React.createElement(App,{initial:${JSON.stringify(state)}}));
  `,
      }),
    )
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Call TOUCH' })).toBeVisible()
}
const pile = (p: Page, k: string) => p.locator('button[data-slot="' + k + '"]').last()
async function transfer(p: Page, a: string, b: string) {
  await pile(p, a).click()
  await pile(p, b).click()
}
async function snap(page: Page, name: string) {
  await mkdir('docs/screenshots', { recursive: true })
  await page.screenshot({ path: 'docs/screenshots/' + name + '.png', fullPage: true, animations: 'disabled' })
}
function crowded() {
  const tableau = [
    [12, 24, 10, 22, 8, 20, 6, 18, 4, 16, 2, 14],
    [25, 37, 23],
    [38, 50],
    [51],
    [64, 76, 62, 74, 60, 72, 58, 70, 56],
    [77, 89],
    [90, 102, 88],
    [103],
  ]
  const foundations = [[0, 1], [13], [26, 27], [39], [52], [65], [78], [91]]
  const used = new Set([...tableau.flat(), ...foundations.flat()])
  const rest = Array.from({ length: 104 }, (_, i) => i).filter((id) => !used.has(id))
  return fixture({
    tableau,
    foundations,
    players: [
      personal({ reserve: rest.slice(0, 7), waste: rest.slice(7, 10), stock: rest.slice(10, 29) }),
      personal({ reserve: rest.slice(29, 37), waste: rest.slice(37, 40), stock: rest.slice(40) }),
    ],
  })
}
for (const [w, h] of [
  [1440, 900],
  [1920, 1080],
  [360, 800],
  [390, 844],
  [844, 390],
]) {
  test('board geometry ' + w + 'x' + h, async ({ browser }, info) => {
    const context = await browser.newContext({
      viewport: { width: w, height: h },
      hasTouch: w < 900,
      reducedMotion: 'reduce',
      baseURL: 'http://127.0.0.1:4183',
    })
    const p = await context.newPage()
    const errors: string[] = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    for (const dense of [false, true]) {
      await p.unrouteAll()
      await open(p, dense ? crowded() : createGame(3))
      await expect(p.locator('.lane')).toHaveCount(8)
      await expect(p.locator('.foundation-slot')).toHaveCount(8)
      await expect(p.locator('.personal-pile')).toHaveCount(6)
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(w)
      expect(await p.evaluate(() => document.documentElement.scrollHeight)).toBe(h)
      await p.locator('img.face').evaluateAll(async (nodes) => {
        await Promise.all(nodes.map((node) => (node as HTMLImageElement).decode()))
      })
      const geometry = await p.locator('.table-row').evaluateAll((rows) =>
        rows.map((row) =>
          [...row.children].map((c) => {
            const r = c.getBoundingClientRect()
            return { x: r.x, end: r.right, y: r.y }
          }),
        ),
      )
      for (const row of geometry)
        for (let i = 1; i < row.length; i++) {
          expect(row[i].x).toBeGreaterThan(row[i - 1].end)
          expect(row[i].y).toBe(row[0].y)
        }
      for (const lane of await p.locator('.lane').all()) {
        const last = lane.locator('.piece').last()
        if (await last.count()) {
          const bounds = (await lane.boundingBox())!,
            exposed = (await last.boundingBox())!
          expect(exposed.x).toBeGreaterThanOrEqual(bounds.x - 1)
          expect(exposed.x + exposed.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1)
        }
      }
      if (dense && w <= 390) {
        const scroll = p.getByRole('slider', { name: 'Scroll tableau 1', exact: true })
        await scroll.press('Home')
        expect(
          await p
            .locator('.fan-scroll')
            .first()
            .evaluate((el) => el.scrollLeft),
        ).toBe(0)
        await scroll.press('End')
        await scroll.blur()
      }
      for (let i = 1; i < 4; i++) expect(geometry[i][0].y).toBeGreaterThan(geometry[i - 1][0].y)
      if (!dense && w === 1440) await snap(p, 'desktop')
      else if (dense && w === 1440) await snap(p, 'crowded')
      else if (!dense && w === 390) await snap(p, 'mobile')
      else await p.screenshot({ path: info.outputPath((dense ? 'crowded' : 'deal') + '.png'), fullPage: true })
    }
    if (w === 844) await p.screenshot({ path: info.outputPath('viewport.png') })
    expect(errors).toEqual([])
    await context.close()
  })
}
test('draw gate, reserve play, stock, discard and turn transfer', async ({ page: p }) => {
  await open(p, fixture())
  await p.getByRole('button', { name: 'South stock, 1 cards' }).click()
  await expect(p.getByRole('status')).toContainText('Play your reserve')
  await transfer(p, 'reserve-0', 'tableau-0')
  await p.getByRole('button', { name: 'South stock, 1 cards' }).click()
  await expect(pile(p, 'drawn-0')).toBeVisible()
  await p.getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(p.getByRole('status')).toContainText('North to play')
  await expect(pile(p, 'waste-0')).toHaveAttribute('data-card', '42')
})
test('mouse drag a card chain, cancel outside and reject an impossible placement', async ({ page: p }) => {
  await open(p, fixture(routeBoard()))
  const bottom = p.locator('[data-card="8"]')
  const r = (await bottom.boundingBox())!,
    dst = (await pile(p, 'tableau-1').boundingBox())!
  async function drag(x: number, y: number) {
    await p.mouse.move(r.x + 4, r.y + 15)
    await p.mouse.down()
    await p.mouse.move(x, y, { steps: 7 })
    await p.mouse.up()
  }
  await drag(3, 3)
  await expect(bottom).toHaveAttribute('data-count', '2')
  await drag(dst.x + 15, dst.y + 25)
  await expect(bottom).toHaveAttribute('data-slot', 'tableau-1')
  await transfer(p, 'tableau-1', 'foundation-0')
  await expect(p.getByRole('status')).toContainText('cannot be made')
})
test('interactive correct proof, baseline reset and counterchallenge', async ({ page: p }) => {
  await p.setViewportSize({ width: 1440, height: 900 })
  const board = routeBoard()
  board.tableau = [board.tableau[0], [34], [], [25, 37], [51, 63, 101], [38, 50], [77], [64, 76]]
  const used = new Set([...board.tableau.flat(), ...board.foundations.flat(), 11, 60, 32, 68])
  const rest = Array.from({ length: 104 }, (_, id) => id).filter((id) => !used.has(id))
  await open(
    p,
    fixture({
      ...board,
      players: [
        personal({ reserve: [...rest.slice(0, 5), 11], stock: rest.slice(5, 37), waste: [32] }),
        personal({ reserve: [...rest.slice(37, 43), 60], stock: rest.slice(43), waste: [68] }),
      ],
    }),
  )
  await transfer(p, 'reserve-0', 'tableau-2')
  await p.getByText('Call TOUCH', { exact: true }).click()
  await expect(p.getByRole('status')).toContainText('TOUCH proof · North')
  await transfer(p, 'tableau-0', 'tableau-1')
  await expect(p.getByRole('status')).toContainText('1 proof move')
  await p.evaluate(async () => {
    await Promise.all(document.getAnimations().map((a) => a.finished))
  })
  await snap(p, 'proof')
  await p.getByText('Reset proof', { exact: true }).click()
  await expect(pile(p, 'tableau-0')).toHaveAttribute('data-card', '20')
  await transfer(p, 'tableau-0', 'tableau-1')
  await transfer(p, 'tableau-0', 'foundation-0')
  await p.getByText('Submit proof', { exact: true }).click()
  await expect(p.getByRole('status')).toContainText('Correct TOUCH')
  await expect(pile(p, 'reserve-0')).toHaveAttribute('data-card', '11')
  await transfer(p, 'reserve-1', 'tableau-2')
  await p.getByText('Call TOUCH', { exact: true }).click()
  await transfer(p, 'reserve-1', 'foundation-0')
  await p.getByText('Submit proof', { exact: true }).click()
  await expect(p.getByRole('status')).toContainText('South to play')
})
test('wrong proof restores interruption and a correct shared proof is retained', async ({ page: p }) => {
  await open(p, fixture(routeBoard()))
  await transfer(p, 'reserve-0', 'tableau-2')
  await p.getByText('Call TOUCH', { exact: true }).click()
  await p.getByText('Submit proof', { exact: true }).click()
  await expect(p.getByRole('status')).toContainText('Incorrect TOUCH')
  await expect(pile(p, 'tableau-2')).toHaveAttribute('data-card', '11')
  await expect(p.getByLabel('North has 2 calls left')).toBeVisible()
  await p.getByText('Call TOUCH', { exact: true }).click()
  await transfer(p, 'tableau-0', 'tableau-1')
  await transfer(p, 'tableau-0', 'foundation-0')
  await p.getByText('Submit proof', { exact: true }).click()
  await expect(p.getByRole('status')).toContainText('proof stands')
  await expect(pile(p, 'foundation-0')).toHaveAttribute('data-card', '8')
})
test('touch selection, opponent loading, win and rematch', async ({ browser }) => {
  const c = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    baseURL: 'http://127.0.0.1:4183',
  })
  const p = await c.newPage()
  await open(p, fixture({ players: [personal({ reserve: [19] }), personal({ reserve: [20], stock: [42] })] }))
  await pile(p, 'reserve-0').tap()
  await pile(p, 'reserve-1').tap()
  await expect(p.getByRole('heading', { name: 'South wins' })).toBeVisible()
  await p.getByRole('button', { name: 'Rematch' }).tap()
  await expect(p.locator('.lane')).toHaveCount(8)
  await c.close()
})
test('waste recycling, keyboard discard and draw result', async ({ page: p }) => {
  await open(p, fixture({ players: [personal({ waste: [42, 43] }), personal({ stock: [44] })] }))
  await p.getByRole('button', { name: 'South stock, 0 cards' }).press('Enter')
  await expect(pile(p, 'drawn-0')).toHaveAttribute('data-card', '42')
  await pile(p, 'drawn-0').press('Enter')
  await pile(p, 'waste-0').press('Enter')
  await expect(p.getByRole('status')).toContainText('North to play')
  const blocked = fixture({
    tableau: [[12], [25], [38], [51], [64], [77], [90], [103]],
    players: [personal({ reserve: [99] }), personal({ reserve: [47] })],
  })
  await p.unrouteAll()
  await open(p, { ...blocked, repeatLimit: 2 })
  for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Pass turn' }).click()
  await expect(p.getByRole('heading', { name: 'Round drawn' })).toBeVisible()
})

test('inconclusive proof can be retried and restart cancels a pending request', async ({ page: p }) => {
  // Limit a single real worker search, then hold the next draw in transit to exercise cancellation.
  await p.addInitScript(() => {
    const NativeWorker = Worker
    window.Worker = class extends NativeWorker {
      limited = false
      override postMessage(request: TableRequest) {
        if (request.kind === 'command' && request.command.kind === 'finish' && !this.limited) {
          this.limited = true
          super.postMessage({ ...request, budget: 1 })
        } else if (
          request.kind === 'command' &&
          request.command.kind === 'play' &&
          request.command.action.kind === 'draw'
        ) {
          setTimeout(() => super.postMessage(request), 1500)
        } else super.postMessage(request)
      }
    }
  })
  await open(p, fixture(routeBoard()))
  await transfer(p, 'reserve-0', 'tableau-2')
  await p.getByText('Call TOUCH', { exact: true }).click()
  await transfer(p, 'tableau-0', 'tableau-1')
  await transfer(p, 'tableau-0', 'foundation-0')
  await p.getByText('Submit proof', { exact: true }).click()
  await expect(p.getByRole('status')).toContainText('Search limit')
  await expect(p.getByLabel('North has 3 calls left')).toBeVisible()
  await p.getByRole('button', { name: 'Retry search' }).click()
  await expect(p.getByRole('status')).toContainText('Correct TOUCH')
  await p.getByRole('button', { name: 'North stock, 1 cards' }).click()
  await expect(p.getByRole('status')).toContainText('Checking')
  await p.getByRole('button', { name: 'Restart', exact: true }).click()
  await p.getByRole('button', { name: 'Restart round' }).click()
  await expect(p.locator('.lane .piece')).toHaveCount(8)
  await expect(p.locator('.foundation-slot .vacant')).toHaveCount(8)
  await expect(p.getByRole('status')).toContainText('Select a card')
})

test('touch drag places a reserve and proof masks its successor', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    baseURL: 'http://127.0.0.1:4183',
  })
  const p = await context.newPage()
  await open(p, fixture({ players: [personal({ stock: [43], reserve: [8, 0] }), personal({ stock: [90] })] }))
  const origin = (await pile(p, 'reserve-0').boundingBox())!,
    dest = (await pile(p, 'tableau-0').boundingBox())!
  const cdp = await context.newCDPSession(p)
  const a = { x: origin.x + origin.width / 2, y: origin.y + origin.height / 2 }
  const b = { x: dest.x + dest.width / 2, y: dest.y + dest.height / 2 }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [b] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(pile(p, 'tableau-0')).toHaveAttribute('data-card', '0')
  await p.getByRole('button', { name: 'Call TOUCH' }).tap()
  await expect(p.getByRole('status')).toContainText('TOUCH proof · North')
  await pile(p, 'reserve-0').tap()
  await pile(p, 'foundation-0').tap()
  await expect(p.getByRole('img', { name: 'South reserve, concealed' })).toBeVisible()
  await expect(p.locator('[data-card="8"]')).toHaveCount(0)
  await context.close()
})

for (const [rank, source, target] of [
  ['nine', 8, 22],
  ['jack', 62, 76],
] as const) {
  test(rank + ' places on the destination lane by click and by overlapping drag', async ({ page }) => {
    const state = fixture({ tableau: [[source], [target], [], [], [], [], [], []] })
    await open(page, state)
    await pile(page, 'tableau-0').click()
    const lane = page.locator('.lane[data-slot="tableau-1"]')
    await lane.click({ position: { x: 5, y: 20 } })
    await expect(pile(page, 'tableau-1')).toHaveAttribute('data-card', String(source), { timeout: 1200 })
    await page.reload()
    await expect(pile(page, 'tableau-0')).toHaveAttribute('data-card', String(source))
    const a = (await pile(page, 'tableau-0').boundingBox())!
    const b = (await pile(page, 'tableau-1').boundingBox())!
    await page.mouse.move(a.x + 4, a.y + 3)
    await page.mouse.down()
    await page.mouse.move(b.x + 4, b.y - 5, { steps: 8 })
    await page.mouse.up()
    await expect(pile(page, 'tableau-1')).toHaveAttribute('data-card', String(source))
  })
}

test('touch and keyboard send placements from reserve and drawn phases through the worker', async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    baseURL: 'http://127.0.0.1:4183',
  })
  const page = await context.newPage()
  await open(
    page,
    fixture({
      players: [personal({ reserve: [8], stock: [62] }), personal({ stock: [43] })],
      tableau: [[22], [76], [], [], [], [], [], []],
    }),
  )
  await pile(page, 'reserve-0').tap()
  await pile(page, 'tableau-0').tap()
  await expect(pile(page, 'tableau-0')).toHaveAttribute('data-card', '8')
  await page.getByRole('button', { name: 'South stock, 1 cards' }).press('Enter')
  await pile(page, 'drawn-0').press('Enter')
  await pile(page, 'tableau-1').press('Space')
  await expect(page.getByRole('heading', { name: 'South wins' })).toBeVisible()
  await context.close()
})
