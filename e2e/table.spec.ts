import { expect, test, type Page } from '@playwright/test'
import type { Request as TableRequest } from '../src/ui/session'
import { mkdir } from 'node:fs/promises'
import { createGame, type GameState } from '../src/engine'
import { emptySlots, fixture, personal, routeBoard } from '../tests/fixtures'

async function open(page: Page, state?: GameState, waitUntil: 'load' | 'domcontentloaded' = 'load') {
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
  await page.goto('/', { waitUntil })
  await expect(page.getByRole('button', { name: 'Call TOUCH' })).toBeVisible()
}
const pile = (p: Page, k: string) => p.locator('button[data-slot="' + k + '"]').last()
async function transfer(p: Page, a: string, b: string) {
  await pile(p, a).click()
  await pile(p, b).click()
}
/** Open the table menu, and one of its items if given. */
async function tableMenu(p: Page, item?: 'Customize table' | 'Restart game' | 'Rules' | 'Leave game') {
  await p.getByRole('button', { name: 'Table menu' }).click()
  if (item) await p.locator('.menu-options').getByRole('button', { name: item, exact: true }).click()
}
/** Close the table menu and go on playing. */
const resumeGame = (p: Page) => p.getByRole('button', { name: 'Resume game' }).click()
/** Leave a game against the computer for the lobby, through the menu's confirmation. */
async function leaveTable(p: Page) {
  await tableMenu(p, 'Leave game')
  await p.locator('dialog .controls').getByRole('button', { name: 'Leave game' }).click()
}
/** Play now opens the computer setup; Start game deals. */
async function playNow(p: Page) {
  await p.getByRole('button', { name: 'Play now' }).click()
  await p.getByRole('dialog', { name: 'Play the computer' }).getByRole('button', { name: 'Start game' }).click()
}
/** Open a lobby tab from the bottom bar. */
const lobbyTab = (p: Page, tab: 'play' | 'club' | 'skins' | 'progress') => p.locator(`.lobby-nav [data-tab="${tab}"]`).click()
/** The lobby's settings sheet saves as it goes; it only closes. */
const closeSettings = (p: Page) => p.getByRole('dialog', { name: 'Settings' }).getByRole('button', { name: 'Close dialog' }).click()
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
  [1366, 768],
  [1280, 720],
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
      const bounds = (selector: string) => p.locator(selector).evaluateAll((nodes) =>
        nodes.map((node) => {
          const r = node.getBoundingClientRect()
          return { x: r.x, end: r.right, y: r.y, bottom: r.bottom }
        }),
      )
      const lanes = await bounds('.tableau-column .lane')
      const left = lanes.slice(0, 4)
      const right = lanes.slice(4)
      const foundations = await bounds('.foundation-slot')
      expect(left).toHaveLength(4)
      expect(right).toHaveLength(4)
      for (let i = 0; i < 8; i++) {
        expect(foundations[i].x).toBeGreaterThan(left[0].end)
        expect(foundations[i].end).toBeLessThan(right[0].x)
        if (i % 4) {
          expect(foundations[i].x).toBeGreaterThan(foundations[i - 1].end)
          expect(foundations[i].y).toBe(foundations[i - 1].y)
        }
      }
      expect(foundations[4].y).toBeGreaterThan(foundations[0].bottom)
      for (let i = 1; i < 4; i++) {
        expect(left[i].y).toBeGreaterThan(left[i - 1].y)
        expect(right[i].y).toBeGreaterThan(right[i - 1].y)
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
      await p.screenshot({ path: info.outputPath((dense ? 'crowded' : 'deal') + '.png'), fullPage: true })
    }
    if (w === 844) await p.screenshot({ path: info.outputPath('viewport.png') })
    expect(errors).toEqual([])
    await context.close()
  })
}

/** A wallet that owns these shop items (the server is not running in these tests). */
const ownItems = (page: Page, items: string[]) => page.addInitScript(owned => {
  if (!localStorage.getItem('touch-wallet-v1')) localStorage.setItem('touch-wallet-v1', JSON.stringify({ coins: 0, owned, recent: [], computerToday: 0, day: '', synced: true, kept: [] }))
}, items)
test('table color changes without restarting and remains selected for a new round', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await ownItems(page, ['table:burgundy', 'table:slate', 'table:photo', 'table:club', 'table:velvet', 'table:home', 'table:vacation', 'table:marble'])
  await open(page, createGame(3))
  const cards = await page.locator('[data-card]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-card')))
  // The table menu's Customize table shows only what this player owns, and a tap puts it on the table.
  await tableMenu(page, 'Customize table')
  const skins = page.locator('dialog .skins')
  await skins.getByRole('tab', { name: /2D tables/ }).click()
  await expect(skins.locator('.skins-item')).toHaveCount(4)
  const colors = new Set<string>()
  for (const [color, name] of [['navy', 'Navy blue'], ['burgundy', 'Burgundy red'], ['slate', 'Slate'], ['emerald', 'Emerald']] as const) {
    await skins.getByRole('button', { name: new RegExp('^' + name + ' ·') }).click()
    await expect(page.locator('.room')).toHaveClass(new RegExp('table-' + color))
    await expect(skins.locator(`[data-item="table:${color}"] button`)).toHaveAttribute('aria-pressed', 'true')
    colors.add(await page.locator('.surface').evaluate((el) => getComputedStyle(el).backgroundImage))
    await page.screenshot({ path: info.outputPath(color + '.png'), animations: 'disabled' })
  }
  expect(colors.size).toBe(4)
  // The 3D tab holds the six photo tables (all sold, all owned here): all use the photo layout, each with its own picture.
  await skins.getByRole('tab', { name: /3D tables/ }).click()
  await expect(skins.locator('.skins-item strong')).toHaveText(['Mahogany room', 'Club room', 'Black velvet', 'Home sweet home', 'Vacation', 'Gold vein'])
  const photos = new Set<string>()
  for (const [name, color] of [['Mahogany room', 'photo'], ['Club room', 'club'], ['Black velvet', 'velvet'], ['Home sweet home', 'home'], ['Vacation', 'vacation'], ['Gold vein', 'marble']] as const) {
    await skins.getByRole('button', { name: new RegExp('^' + name + ' ·') }).click()
    await expect(page.locator('.room')).toHaveClass(new RegExp('table-' + color))
    await expect(page.locator('.room')).toHaveClass(/table-photo/)
    photos.add(await page.locator('.surface').evaluate((el) => getComputedStyle(el).backgroundImage))
  }
  expect(photos.size).toBe(6)
  await skins.getByRole('tab', { name: /2D tables/ }).click()
  await skins.getByRole('button', { name: /^Navy blue ·/ }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await resumeGame(page)
  expect(await page.locator('[data-card]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-card')))).toEqual(cards)
  await tableMenu(page, 'Restart game')
  await page.getByRole('button', { name: 'Restart round' }).click()
  await expect(page.getByRole('button', { name: 'Call TOUCH' })).toBeVisible()
  await expect(page.locator('.room')).toHaveClass(/table-navy/)
})

test('card rank and suit stay visible until the face artwork loads', async ({ page }) => {
  let releaseImage = () => {}
  const imageGate = new Promise<void>((resolve) => {
    releaseImage = resolve
  })
  await page.route('**/src/ui/deck/AC.svg', async (route) => {
    await imageGate
    await route.continue()
  })
  await open(page, fixture({ tableau: [[0], [], [], [], [], [], [], []] }), 'domcontentloaded')
  const face = page.locator('[data-card="0"] .face-art')
  await expect(face).toHaveAttribute('data-face-loaded', 'false')
  await expect(face.locator('.face-placeholder-corner')).toHaveText('A♣\uFE0E')
  releaseImage()
  await expect(face).toHaveAttribute('data-face-loaded', 'true')
})

test('card rank and suit remain visible when face artwork fails to load', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.route('**/src/ui/deck/AC.svg', (route) => route.abort())
  await open(page, fixture({ tableau: [[0], [], [], [], [], [], [], []] }))
  const face = page.locator('[data-card="0"] .face-art')
  await expect(face.locator('.face-placeholder-corner')).toHaveText('A♣\uFE0E')
  await expect.poll(() => errors.some((error) => error.includes('Unable to load card artwork'))).toBe(true)
  await expect(face).toHaveAttribute('data-face-loaded', 'false')
})

test('lobby fits portrait, landscape and desktop viewports', async ({ page }) => {
  for (const [width, height] of [[1440, 900], [360, 800], [390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.getByRole('button', { name: 'Play now' })).toBeVisible()
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    }))
    expect(dimensions.width).toBe(width)
    expect(dimensions.height).toBeLessThanOrEqual(height)
  }
})

test('computer-only startup selects difficulty in the setup, keeps it for the game, and layout lives in settings', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Play now' })).toBeVisible()
  await expect(page.locator('.surface')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Local two-player/ })).toHaveCount(0)
  await expect(page.getByLabel('Game mode')).toHaveCount(0)
  // Layout is a lobby setting; it applies to the next game.
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Layout').selectOption('portrait')
  await closeSettings(page)
  await page.getByRole('button', { name: 'Play now' }).click()
  const setup = page.getByRole('dialog', { name: 'Play the computer' })
  const difficultyOptions = setup.getByRole('group', { name: 'Computer difficulty' })
  await difficultyOptions.getByRole('button', { name: 'Hard' }).click()
  await expect(difficultyOptions.getByRole('button', { name: 'Hard' })).toHaveAttribute('aria-pressed', 'true')
  await setup.getByRole('group', { name: 'Pace' }).getByRole('button').first().click()
  await setup.getByRole('button', { name: 'Start game' }).click()
  await expect(page.locator('.surface')).toBeVisible()
  await expect(page.getByText('Partner', { exact: true }).first()).toBeVisible()
  await expect(page.locator('.mode')).toContainText('Computer · hard')
  await expect(page.locator('.seat-note')).toHaveText('Hard')
  await expect(page.locator('.room')).toHaveClass(/orientation-portrait/)
  const portraitWidth = await page.locator('.foundation-slot').first().evaluate((el) => el.getBoundingClientRect().width)
  // The difficulty is fixed during the game: the table menu offers pace and the highlight, not difficulty.
  await tableMenu(page)
  await expect(page.getByLabel('Game mode')).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Computer difficulty' })).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Pace' }).getByRole('button').first()).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.menu-options button')).toHaveText(['Customize table', 'Rules', 'Restart game', 'Leave game'])
  await resumeGame(page)
  await leaveTable(page)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Layout').selectOption('landscape')
  await closeSettings(page)
  await page.getByRole('button', { name: /Continue your game/ }).click()
  await expect(page.locator('.room')).toHaveClass(/orientation-landscape/)
  const landscapeWidth = await page.locator('.foundation-slot').first().evaluate((el) => el.getBoundingClientRect().width)
  expect(landscapeWidth).toBeLessThan(portraitWidth)
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([390, 844])
  // The setup remembers the last choices.
  await leaveTable(page)
  await page.getByRole('button', { name: 'Play now' }).click()
  await expect(page.getByRole('group', { name: 'Computer difficulty' }).getByRole('button', { name: 'Hard' })).toHaveAttribute('aria-pressed', 'true')
})

test('startup deals a computer-only round by default', async ({ page }) => {
  await page.goto('/')
  await playNow(page)
  await expect(page.getByRole('button', { name: 'Call TOUCH' })).toBeVisible()
  await expect(page.locator('.mode')).toContainText('Computer · normal')
})

test('computer takes a full drawn-card turn through the worker', async ({ page }) => {
  const state = fixture({
    active: 1, phase: 'drawn',
    players: [personal({ reserve: [11], stock: [42] }), personal({ reserve: [50], stock: [44], drawn: 9 })],
    tableau: [[12], [25], [38], [51], [64], [77], [90], [103]],
  })
  await page.addInitScript((initial: GameState) => {
    const NativeWorker = Worker
    window.Worker = class extends NativeWorker {
      override postMessage(request: TableRequest) {
        super.postMessage(request.kind === 'start' && request.mode === 'computer' ? { ...request, initial } : request)
      }
    }
  }, state)
  await page.goto('/')
  await playNow(page)
  await expect(page.getByRole('status')).toContainText('Your turn', { timeout: 15000 })
  await expect(pile(page, 'waste-1')).toHaveAttribute('data-card', '9')
})

test('computer retries proof submission when its search is inconclusive', async ({ page }) => {
  const state = fixture(routeBoard())
  await page.addInitScript((initial: GameState) => {
    const NativeWorker = Worker
    window.Worker = class extends NativeWorker {
      advances = 0
      limited = false
      override postMessage(request: TableRequest) {
        if (request.kind === 'start' && request.mode === 'computer') super.postMessage({ ...request, initial })
        else if (request.kind === 'advance') {
          this.advances++
          if (this.advances === 4 && !this.limited) {
            this.limited = true
            super.postMessage({ ...request, budget: 0 })
          } else super.postMessage(request)
        } else super.postMessage(request)
      }
    }
  }, state)
  await page.goto('/')
  await playNow(page)
  await transfer(page, 'reserve-0', 'tableau-2')
  await expect(page.getByRole('button', { name: 'Next proof move' })).toBeVisible({ timeout: 15000 })
  await page.getByRole('button', { name: 'Next proof move' }).click()
  await page.getByRole('button', { name: 'Next proof move' }).click()
  await page.getByRole('button', { name: 'Accept and continue' }).click()
  const retry = page.getByRole('button', { name: 'Retry TOUCH search' })
  await expect(retry).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole('status')).toContainText('Computer TOUCH search was inconclusive')
  await expect(page.getByLabel('Partner · 3 calls left')).toBeVisible()
  await retry.click()
  await expect(page.getByRole('status')).toContainText('Correct TOUCH', { timeout: 15000 })
})

test('computer proof waits for review, replays, and resumes the round', async ({ page }) => {
  const state = fixture(routeBoard())
  await page.addInitScript((initial: GameState) => {
    const NativeWorker = Worker
    window.Worker = class extends NativeWorker {
      override postMessage(request: TableRequest) {
        super.postMessage(request.kind === 'start' && request.mode === 'computer' ? { ...request, initial } : request)
      }
    }
  }, state)
  await page.goto('/')
  await playNow(page)
  await transfer(page, 'reserve-0', 'tableau-2')
  const next = page.getByRole('button', { name: 'Next proof move' })
  await expect(next).toBeVisible({ timeout: 15000 })
  await expect(pile(page, 'tableau-0')).toHaveAttribute('data-card', '20')
  // The proof is told step by step: the disputed move, the card that could reach a foundation, and the next move lit up.
  const story = page.locator('.proof-story')
  await expect(story).toContainText('Before your move: Q of clubs · Me reserve → tableau 3')
  await expect(story).toContainText('9 of clubs could reach a foundation in 2 moves.')
  await expect(story.locator('.proof-step')).toHaveText('Step 1 of 2: 8 of diamonds · tableau 1 → tableau 2')
  await expect(page.locator('.lane[data-slot="tableau-0"] .piece[data-card="20"]')).toHaveClass(/hint-source/)
  await expect(page.locator('.lane[data-slot="tableau-1"] .vacant')).toHaveClass(/hint-target/)
  await page.waitForTimeout(700)
  await expect(pile(page, 'tableau-0')).toHaveAttribute('data-card', '20')
  await next.press('Enter')
  await expect(pile(page, 'tableau-1')).toHaveAttribute('data-card', '20')
  await page.getByRole('button', { name: 'Replay proof' }).press('Enter')
  await expect(pile(page, 'tableau-0')).toHaveAttribute('data-card', '20')
  await next.click()
  await expect(pile(page, 'tableau-1')).toHaveAttribute('data-card', '20')
  await expect(story.locator('.proof-step')).toHaveText('Step 2 of 2: 9 of clubs · tableau 1 → foundation 1')
  await next.click()
  await expect(pile(page, 'foundation-0')).toHaveAttribute('data-card', '8')
  await expect(story.locator('.proof-step')).toHaveText('The route reached a foundation. Accept to continue.')
  await page.waitForTimeout(700)
  await expect(page.getByRole('button', { name: 'Accept and continue' })).toBeVisible()
  await page.getByRole('button', { name: 'Accept and continue' }).click()
  await expect(page.getByRole('status')).toContainText('Correct TOUCH')
  await expect(page.getByRole('status')).not.toContainText('Correct TOUCH', { timeout: 15000 })
})

for (const [width, height] of [[1366, 768], [1440, 900], [1280, 720], [360, 800], [390, 844], [844, 390]]) {
  test(`computer proof controls fit ${width}x${height}`, async ({ browser }, info) => {
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: width < 900, reducedMotion: 'reduce',
      baseURL: 'http://127.0.0.1:4183',
    })
    const page = await context.newPage()
    await page.addInitScript((initial: GameState) => {
      const NativeWorker = Worker
      window.Worker = class extends NativeWorker {
        override postMessage(request: TableRequest) {
          super.postMessage(request.kind === 'start' && request.mode === 'computer' ? { ...request, initial } : request)
        }
      }
    }, fixture(routeBoard()))
    await page.goto('/')
    await playNow(page)
    await transfer(page, 'reserve-0', 'tableau-2')
    const next = page.getByRole('button', { name: 'Next proof move' })
    await expect(next).toBeVisible({ timeout: 15000 })
    await next.click()
    await expect(page.getByRole('status')).toContainText('Step 2 of 2:')
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([width, height])
    await page.screenshot({ path: info.outputPath('proof.png') })
    await next.click()
    await expect(page.getByRole('button', { name: 'Accept and continue' })).toBeVisible()
    await context.close()
  })
}

test('human interrupts the computer between atomic moves', async ({ page }) => {
  const state = fixture({ active: 1, tableau: [[0], [], [], [], [], [], [], []] })
  await page.addInitScript((initial: GameState) => {
    const NativeWorker = Worker
    window.Worker = class extends NativeWorker {
      override postMessage(request: TableRequest) {
        super.postMessage(request.kind === 'start' && request.mode === 'computer' ? { ...request, initial } : request)
      }
    }
  }, state)
  await page.goto('/')
  await playNow(page)
  await expect(pile(page, 'foundation-0')).toHaveAttribute('data-card', '0', { timeout: 15000 })
  await page.getByRole('button', { name: 'Call TOUCH' }).click()
  await expect(page.getByRole('status')).toContainText('TOUCH proof · Me')
  // The call stops the table with a big alarm, which clears by itself.
  await expect(page.getByRole('alert')).toContainText('You called TOUCH')
  await expect(pile(page, 'tableau-0')).toHaveAttribute('data-card', '0')
  await page.waitForTimeout(2200)
  await expect(page.getByRole('status')).toContainText('TOUCH proof · Me')
  await expect(pile(page, 'tableau-0')).toHaveAttribute('data-card', '0')
})

test('computer retries an inconclusive TOUCH before acting on a discard', async ({ page }) => {
  const state = fixture({
    phase: 'drawn',
    players: [personal({ reserve: [11], stock: [42], drawn: 0 }), personal({ reserve: [50], stock: [44] })],
  })
  await page.addInitScript((initial: GameState) => {
    const NativeWorker = Worker
    window.Worker = class extends NativeWorker {
      discarded = false
      limited = false
      override postMessage(request: TableRequest) {
        if (request.kind === 'start' && request.mode === 'computer') super.postMessage({ ...request, initial })
        else if (request.kind === 'command' && request.command.kind === 'play' && request.command.action.kind === 'discard') {
          this.discarded = true
          super.postMessage(request)
        } else if (request.kind === 'plan' && this.discarded && !this.limited) {
          this.limited = true
          super.postMessage({ ...request, budget: 0 })
        } else super.postMessage(request)
      }
    }
  }, state)
  await page.goto('/')
  await playNow(page)
  await page.getByRole('button', { name: 'Discard', exact: true }).click()
  const retry = page.getByRole('button', { name: 'Retry TOUCH search' })
  await expect(retry).toBeVisible()
  await expect(page.getByRole('status')).toContainText('TOUCH search was inconclusive')
  await expect(pile(page, 'waste-0')).toHaveAttribute('data-card', '0')
  await expect(page.getByLabel('Partner · 3 calls left')).toBeVisible()
  await retry.click()
  await expect(page.getByRole('status')).toContainText('The computer called TOUCH', { timeout: 15000 })
})

test('draw gate, reserve play, stock, discard and turn transfer', async ({ page: p }) => {
  await open(p, fixture())
  await p.getByRole('button', { name: 'Me stock, 1 cards' }).click()
  await expect(p.getByRole('status')).toContainText('Play your reserve')
  await expect(p.getByRole('status')).toHaveCSS('clip-path', 'inset(50%)')
  await expect(p.locator('.personal-pile.reserve-nudge')).toHaveCount(1)
  await transfer(p, 'reserve-0', 'tableau-0')
  await p.getByRole('button', { name: 'Me stock, 1 cards' }).click()
  await expect(pile(p, 'drawn-0')).toBeVisible()
  await p.getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(p.getByRole('status')).toContainText('Partner’s turn')
  await expect(p.getByRole('status')).toHaveCSS('clip-path', 'inset(50%)')
  await expect(p.locator('.active-seat')).toHaveAccessibleName('Partner')
  await expect(pile(p, 'waste-0')).toHaveAttribute('data-card', '42')
})
test('a covered card on a face skin shows the skin stock, not the table through it', async ({ page: p }) => {
  const skin = process.env.TOUCH_SKIN ?? 'noir'
  await p.addInitScript(s => localStorage.setItem('touch.faceSkin', s), skin)
  await open(p, fixture(routeBoard()))
  const bottom = p.locator('[data-card="8"]'), r = (await bottom.boundingBox())!
  await p.mouse.move(r.x + 4, r.y + 15)
  await p.mouse.down()
  await p.mouse.move(3, 3, { steps: 7 })
  await p.mouse.up()
  await expect(bottom).toHaveAttribute('data-count', '2')
  const art = bottom.locator('.face-art')
  await expect(art).toHaveClass(new RegExp('skin-' + skin))
  await expect(art).not.toHaveCSS('background-image', 'none')
  if (process.env.TOUCH_SHOT) await p.waitForTimeout(1500), await p.locator('.surface').screenshot({ path: process.env.TOUCH_SHOT })
})
test('mouse drag a card chain, cancel outside and reject an impossible placement', async ({ page: p }) => {
  await open(p, fixture(routeBoard()))
  const bottom = p.locator('[data-card="8"]')
  const r = (await bottom.boundingBox())!,
    dst = (await pile(p, 'tableau-1').boundingBox())!
  // A pile on the left half fans out to the left, so its covered card shows its right strip.
  const strip = await p.locator('.lane[data-slot="tableau-0"]').getAttribute('data-out') === 'left' ? r.x + r.width - 4 : r.x + 4
  async function drag(x: number, y: number) {
    await p.mouse.move(strip, r.y + 15)
    await p.mouse.down()
    await p.mouse.move(x, y, { steps: 7 })
    await p.mouse.up()
  }
  await drag(3, 3)
  await expect(bottom).toHaveAttribute('data-count', '2')
  // The covered card shows only its index, never slivers of its artwork; the top card shows its artwork.
  await expect(bottom.locator('img.card.face')).toBeHidden()
  await expect(bottom.locator('.card-index')).toBeVisible()
  await expect(p.locator('.lane .piece[data-count="1"]').first().locator('img.card.face')).toBeVisible()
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
  await expect(p.getByRole('status')).toContainText('TOUCH proof · Partner')
  await transfer(p, 'tableau-0', 'tableau-1')
  await expect(p.getByRole('status')).toContainText('1 proof move')
  // The TOUCH alarm leaves the table before the screenshot (its cancelled animations are not waited for).
  await expect(p.getByRole('alert')).toBeHidden({ timeout: 5000 })
  await p.evaluate(async () => {
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)))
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
  await expect(p.getByRole('status')).toContainText('Your turn')
})
test('wrong proof restores interruption and a correct shared proof is retained', async ({ page: p }) => {
  await open(p, fixture(routeBoard()))
  await transfer(p, 'reserve-0', 'tableau-2')
  await p.getByText('Call TOUCH', { exact: true }).click()
  await p.getByText('Submit proof', { exact: true }).click()
  await expect(p.getByRole('status')).toContainText('Incorrect TOUCH')
  await expect(pile(p, 'tableau-2')).toHaveAttribute('data-card', '11')
  // "Why?" shows what the computer checked.
  await p.getByRole('button', { name: 'Why?' }).click()
  await expect(p.locator('.ruling-why-card')).toContainText('did not reach the center')
  await p.screenshot({ path: 'docs/screenshots/ruling-why-2.0.98.png' })
  await p.getByRole('button', { name: 'Why?' }).click()
  await expect(p.getByLabel('Partner · 2 calls left')).toBeVisible()
  // The calls left show as aces over the TOUCH button, and each plate wears its deck's back.
  await expect(p.locator('button.touch .touch-calls svg')).toHaveCount(3)
  await expect(p.locator('button.touch .touch-calls svg.on')).toHaveCount(2)
  await expect(p.locator('.seat-name .seal svg.back-emblem')).toHaveCount(2)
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
  await expect(p.getByRole('heading', { name: 'You win' })).toBeVisible()
  await p.getByRole('button', { name: 'Rematch' }).tap()
  await expect(p.locator('.lane')).toHaveCount(8)
  await c.close()
})
test('waste recycling, keyboard discard and draw result', async ({ page: p }) => {
  await open(p, fixture({ players: [personal({ waste: [42, 43] }), personal({ stock: [44] })] }))
  await p.getByRole('button', { name: 'Me stock, 0 cards' }).press('Enter')
  await expect(pile(p, 'drawn-0')).toHaveAttribute('data-card', '42')
  await expect(pile(p, 'drawn-0')).toHaveClass(/selected/)
  await pile(p, 'waste-0').press('Enter')
  await expect(p.getByRole('status')).toContainText('Partner’s turn')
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
  await expect(p.getByLabel('Partner · 3 calls left')).toBeVisible()
  await p.getByRole('button', { name: 'Retry search' }).click()
  await expect(p.getByRole('status')).toContainText('Correct TOUCH')
  await p.getByRole('button', { name: 'Partner stock, 1 cards' }).click()
  await expect(p.getByRole('status')).toContainText('Checking')
  await tableMenu(p, 'Restart game')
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
  await expect(p.getByRole('status')).toContainText('TOUCH proof · Partner')
  await pile(p, 'reserve-0').tap()
  await pile(p, 'foundation-0').tap()
  await expect(p.getByRole('img', { name: 'Me reserve, concealed' })).toBeVisible()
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
  await page.getByRole('button', { name: 'Me stock, 1 cards' }).press('Enter')
  await expect(pile(page, 'drawn-0')).toHaveClass(/selected/)
  await pile(page, 'tableau-1').press('Space')
  await expect(page.getByRole('heading', { name: 'You win' })).toBeVisible()
  await context.close()
})

test('Hebrew persists on reload and the table menu follows it',async({page})=>{
  await page.setViewportSize({width:360,height:800})
  await page.goto('/')
  // The language is chosen in settings; the lobby's top bar keeps only the wallet and settings.
  await expect(page.getByLabel('Language',{exact:true})).toHaveCount(0)
  await page.getByRole('button',{name:'Settings'}).click()
  await page.getByRole('group',{name:'Language'}).getByRole('button',{name:'עברית'}).click()
  await expect(page.getByRole('heading',{name:'הגדרות'})).toBeVisible()
  await page.getByRole('button',{name:'סגירת החלון'}).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang','he')
  await expect(page.locator('.lobby-nav button')).toHaveText(['מועדון','סקינים','משחק','התקדמות','חנות'])
  await page.getByRole('button',{name:'שחקו עכשיו'}).click()
  await page.getByRole('button',{name:'התחלת משחק'}).click()
  await expect(page.locator('.seat-name strong')).toHaveText(['יריב', 'אני'])
  await page.getByRole('button',{name:'תפריט המשחק'}).click()
  await expect(page.getByRole('button',{name:'חזרה למשחק'})).toBeVisible()
  await expect(page.locator('.menu-options button').first()).toHaveText('התאמת השולחן')
})

test('drawing a nine displays its rank while its artwork is delayed',async({page})=>{
  let release!:()=>void
  const gate=new Promise<void>(resolve=>{release=resolve})
  await page.route('**/src/ui/deck/9C.svg',async route=>{await gate;await route.continue()})
  try {
    await open(page,fixture({players:[personal({stock:[8]}),personal({stock:[42]})]}))
    await page.getByRole('button',{name:'Me stock, 1 cards'}).click()
    const face=page.locator('[data-slot="drawn-0"] .face-art')
    await expect(face.locator('.face-placeholder-center')).toHaveText('9')
    release()
    await expect(face).toHaveAttribute('data-face-loaded','true')
    await expect(face.locator('img')).toHaveAttribute('src',/9C\.svg/)
  } finally {release()}
})

/** Where the parts of a room stand on the screen, whole pixels. */
const roomParts = (page: Page) => page.evaluate(() => Object.fromEntries([
  ['header', '.room > header'], ['brand', '.room > header .brand'], ['leave', '.room > header .table-leave'], ['menu', '.room > header .table-menu'],
  ['surface', '.surface'], ['partner', '.surface > .seat:first-of-type'], ['me', '.surface > .seat:last-of-type'],
  ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(i => [['lane-' + i, `.lane[data-slot="tableau-${i}"]`], ['center-' + i, `.foundation-slot[data-slot="foundation-${i}"]`]]),
  ['footer', '.room > footer'], ['hint', 'footer .hint-button'], ['touch', 'footer .touch'],
].map(([name, selector]) => {
  const r = document.querySelector(selector)?.getBoundingClientRect()
  return [name, r && [r.x, r.y, r.width, r.height].map(Math.round)]
})))
/** The room's parts once two readings 300 ms apart agree, so the table's entrance is over. */
async function settled(page: Page) {
  let last = ''
  for (let i = 0; i < 20; i++) {
    const now = JSON.stringify(await roomParts(page))
    if (now === last) return JSON.parse(now) as Record<string, number[] | undefined>
    last = now; await page.waitForTimeout(300)
  }
  throw new Error('The room did not settle')
}
for (const [width, height] of [[360, 800], [360, 640], [412, 915], [844, 390]]) for (const tableColor of ['emerald', 'photo'])
  test(`the tutorial is the game's own room: every part stands where it does in a game (${width}x${height}, ${tableColor})`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.addInitScript(color => {
      localStorage.setItem('touch-intro-seen', '1'); localStorage.setItem('touch-tutorial-complete', '1')
      localStorage.setItem('touch-gifts-v1', JSON.stringify([color]))
      localStorage.setItem('touch-preferences-v1', JSON.stringify({ tableColor: color, reduceMotion: true }))
    }, tableColor)
    await page.goto('/')
    await playNow(page)
    await expect(page.locator('footer .hint-button')).toBeVisible()
    // Measure on the player's turn, as the tutorial stands: on the computer's turn its seat line is longer and can wrap.
    await expect(page.locator('.surface > .seat:first-of-type')).not.toContainText('Playing now', { timeout: 30_000 })
    const game = await settled(page)
    await page.reload()
    await page.evaluate(() => localStorage.setItem('touch-lessons-v1', 'lesson:The stock'))
    await page.locator('.entry-learn').click()
    await expect(page.locator('footer .hint-button')).toBeVisible()
    // The stage's sentence comes in after the table; measure once it is there and the deal has settled.
    await expect(page.locator('.learn-say')).toBeVisible()
    expect(await settled(page)).toEqual(game)
    // The sentence and the stage buttons stand in the open: over no card, plate or button.
    const clear = await page.evaluate(() => {
      const own = [...document.querySelectorAll('.learn-say, .learn-next, .learn-nav button')].map(el => el.getBoundingClientRect())
      return own.length >= 3 && [...document.querySelectorAll('.surface .piece, .surface .foundation-slot, .surface .personal-pile button, .seat-name, footer button, header nav button')].every(el => {
        const r = el.getBoundingClientRect()
        return !r.width || own.every(o => r.right <= o.left + 1 || r.left >= o.right - 1 || r.bottom <= o.top + 1 || r.top >= o.bottom - 1)
      })
    })
    expect(clear).toBe(true)
  })

test('the tutorial shows each move on the real table, waits for the player and ends in a won game', async ({ browser }) => {
  test.setTimeout(420_000)
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  const say = page.locator('.learn-say p')
  const waiting = page.locator('footer .hint-button:enabled')
  /** A real one-finger drag from a pile's card to another pile. */
  const touchDrag = async (from: string, to: string, count = 1) => {
    const at = async (place: string, n = 1) => (await page.locator(`:is(.piece[data-count="${n}"], .vacant)[data-slot="${place}"]`).last().boundingBox())!
    const a = await at(from, count), b = await at(to)
    // A covered card of a run is held by its open edge, on the side away from the card over it.
    const next = count > 1 ? await at(from, count - 1) : undefined, edge = next ? (next.x > a.x ? 5 : a.width - 5) : a.width / 2, x = a.x + edge, y = a.y + a.height / 2, u = b.x + b.width / 2, v = b.y + b.height / 2
    const cdp = await context.newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    // Machine-fast on purpose: a drawn card let go over a legal pile is placed however fast the finger moved (stage 10).
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (u - x) * i / 8, y: y + (v - y) * i / 8 }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
  }
  /** Explanations wait for a tap anywhere: on a card here, where it must play nothing. */
  const goOn = async () => { if (await page.locator('.learn-next').count()) await page.touchscreen.tap(232, 640) }
  const turn = async (text: string | RegExp) => {
    await expect(async () => {
      await goOn()
      await expect(say).toContainText(text, { timeout: 250 })
      await expect(waiting).toBeVisible({ timeout: 250 })
    }).toPass({ timeout: 60_000, intervals: [300] })
    await page.waitForTimeout(350)
  }
  await page.goto('/')
  await expect(page.locator('.entry-new')).toBeVisible()
  await page.getByRole('button', { name: /Learn to play/ }).click()
  // An explanation stays until a tap, and a tap plays nothing.
  await expect(page.locator('.learn-next')).toBeVisible()
  await page.waitForTimeout(3000)
  await expect(say).toContainText('no cards left wins')
  // 1. The goal: three hearts are shown, the last one is the player's.
  await turn('One card left')
  await touchDrag('reserve-0', 'foundation-0')
  // 2. The center. A wrong place first: the card goes home and nothing moves on.
  await turn('Now you.')
  await touchDrag('reserve-0', 'foundation-1')
  await expect(page.locator('.surface .hint-source')).toHaveCount(1)
  await expect(page.locator('[data-slot="reserve-0"] [data-visual], [data-slot="reserve-0"].piece')).not.toHaveCount(0)
  await touchDrag('reserve-0', 'foundation-0')
  await turn('One more.')
  await touchDrag('reserve-0', 'foundation-1')
  await turn('An ace opens')
  await touchDrag('reserve-0', 'foundation-5')
  // 3. The sides, by taps this time.
  await turn('Now you.')
  await page.locator('.piece[data-slot="reserve-0"]').tap(); await page.locator('.piece[data-slot="tableau-3"]').last().tap()
  await turn('One more.')
  await touchDrag('reserve-0', 'tableau-1')
  // 4. Not allowed: a wrong try gets its reason and nothing moves.
  await turn('where does the nine go')
  await touchDrag('reserve-0', 'tableau-0')
  await expect(say).toContainText('The same color')
  await expect(page.locator('.lane[data-slot="tableau-0"] .piece')).toHaveCount(1)
  await touchDrag('reserve-0', 'tableau-3')
  await turn('where does the six go')
  await touchDrag('reserve-0', 'tableau-4')
  // 5. Clearing a place.
  await turn('Clear a place for the queen')
  await touchDrag('tableau-4', 'tableau-1')
  await turn('And now the queen')
  await touchDrag('reserve-0', 'tableau-4')
  // 6. A run of three, held by its lowest card.
  await turn('Two empty places carry three')
  await touchDrag('tableau-6', 'tableau-1', 3)
  await expect(page.locator('.lane[data-slot="tableau-1"] .piece')).toHaveCount(4)
  await turn('Another place is free')
  await touchDrag('reserve-0', 'tableau-6')
  // 7. Loading the opponent: reserve, waste, and a side card.
  await turn('Load their reserve')
  await touchDrag('reserve-0', 'reserve-1')
  await turn('Their waste takes a card too')
  await touchDrag('reserve-0', 'waste-1')
  await turn('A side card too')
  await touchDrag('tableau-4', 'reserve-1')
  await turn('Now the king has a place')
  await touchDrag('reserve-0', 'tableau-4')
  // 8. The way to the center.
  await turn('Free the nine')
  await touchDrag('tableau-4', 'tableau-0')
  await turn('And up.')
  await touchDrag('tableau-4', 'foundation-2')
  await turn('The eight has no place')
  await touchDrag('tableau-2', 'reserve-1')
  await turn('And up.')
  await touchDrag('tableau-2', 'foundation-0')
  // 9. The order: the reserve is refused while a card can climb.
  await turn('Now you, in that order.')
  await touchDrag('reserve-0', 'tableau-0')
  await expect(say).toContainText('The center comes first')
  await expect(page.locator('.lane[data-slot="tableau-0"] .piece')).toHaveCount(1)
  await touchDrag('tableau-1', 'foundation-1')
  await turn('And now?')
  await touchDrag('reserve-0', 'tableau-0')
  await expect(page.locator('.learn-count')).toHaveText('3'); await turn('And now?')
  await touchDrag('reserve-0', 'reserve-1')
  await expect(page.locator('.learn-count')).toHaveText('4'); await turn('And now?')
  await page.locator('[data-stock="0"]').tap()
  // 10. The stock.
  await turn('Tap the stock')
  await page.locator('[data-stock="0"]').tap()
  await turn('Find it a place')
  await touchDrag('drawn-0', 'tableau-1')
  await turn('You may draw again')
  await page.locator('[data-stock="0"]').tap()
  await turn('No place?')
  await touchDrag('drawn-0', 'waste-0')
  // 11. When a pile runs out.
  await turn('The last reserve card')
  await touchDrag('reserve-0', 'tableau-0')
  await turn('The waste turns over')
  await page.locator('[data-stock="0"]').tap()
  await turn('comes back first')
  await touchDrag('drawn-0', 'tableau-5')
  // 12. TOUCH.
  await turn('Did they miss')
  await page.locator('footer .touch').tap()
  await expect(page.locator('.touch-alarm')).toBeVisible()
  await expect(say).toContainText('Which move did they miss?', { timeout: 10_000 })
  await touchDrag('reserve-1', 'foundation-1')
  await expect(say).toContainText('Submit your proof')
  await page.getByRole('button', { name: 'Submit proof' }).tap()
  // 13. A hidden miss, proved in two moves.
  await turn('TOUCH!')
  await page.locator('footer .touch').tap()
  await expect(say).toContainText('First clear the card', { timeout: 10_000 })
  await touchDrag('tableau-2', 'tableau-6')
  await expect(say).toContainText('And up.')
  await touchDrag('tableau-2', 'foundation-0')
  await expect(say).toContainText('Submit your proof')
  await page.getByRole('button', { name: 'Submit proof' }).tap()
  // 14. The short game is listed in the tutorial's menu, and leaving is always one tap away.
  await expect(async () => { await goOn(); await expect(page.locator('.learn-progress i').nth(13)).toHaveClass('now', { timeout: 250 }) }).toPass({ timeout: 40_000 })
  await page.locator('.table-menu').tap()
  await expect(page.locator('.learn-stages button')).toHaveCount(19)
  await page.locator('.learn-stages button').nth(14).tap()
  // 15. Tap and place: a drag does not count here, two taps do.
  await turn('Tap the card, then its place')
  await touchDrag('reserve-0', 'tableau-2')
  await expect(say).toContainText('This time with taps')
  await page.locator('.piece[data-slot="reserve-0"]').tap(); await page.locator('.piece[data-slot="tableau-2"]').last().tap()
  await turn('A whole run too')
  const run = (await page.locator('.piece[data-slot="tableau-6"][data-count="2"]').boundingBox())!, over = (await page.locator('.piece[data-slot="tableau-6"][data-count="1"]').boundingBox())!
  await page.touchscreen.tap(over.x > run.x ? run.x + 5 : run.x + run.width - 5, run.y + run.height / 2)
  await page.locator('.piece[data-slot="tableau-3"]').last().tap()
  await expect(page.locator('.lane[data-slot="tableau-3"] .piece')).toHaveCount(3)
  // 16. Two quick taps: the long pile opens, and the reserve goes to the empty place.
  await turn('Two quick taps on the long pile')
  const twice = async (selector: string) => { const b = (await page.locator(selector).last().boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2; await page.touchscreen.tap(x, y); await page.touchscreen.tap(x, y) }
  await twice('.piece[data-slot="tableau-3"][data-count="1"]')
  await expect(page.locator('.pile-peek-card')).toHaveCount(6)
  await page.locator('.pile-peek').tap()
  await turn('Two quick taps on the nine')
  await twice('.piece[data-slot="reserve-0"]')
  await expect(page.locator('.lane[data-slot="tableau-7"] .piece')).toHaveCount(1)
  // 17. A flick upward throws the drawn card.
  await turn('Tap the stock')
  await page.locator('[data-stock="0"]').tap()
  await turn('Flick it up')
  const drawn = (await page.locator('.piece[data-slot="drawn-0"]').boundingBox())!, cdp = await context.newCDPSession(page), x = drawn.x + drawn.width / 2, y = drawn.y + drawn.height / 2
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 22 * i }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
  // 18. Hint and Undo.
  await turn('Press Hint')
  await page.locator('footer .hint-button').tap()
  await turn('Play the move it shows')
  await touchDrag('reserve-0', 'tableau-0')
  await turn('Press Undo')
  await page.locator('footer .undo-button').tap()
  await expect(page.locator('.lane[data-slot="tableau-0"] .piece')).toHaveCount(1)
  await expect(async () => { await goOn(); await expect(page.locator('.result h1')).toBeVisible({ timeout: 250 }) }).toPass({ timeout: 40_000 })
  await page.getByRole('button', { name: 'Once more' }).tap()
  await page.locator('.table-leave').tap()
  await expect(page.getByRole('button', { name: /Learn to play/ })).toBeVisible()
  await page.reload()
  await expect(page.locator('.entry-new')).toHaveCount(0)
  await context.close()
})
test('a game against the computer survives a reload and the daily deal is offered', async ({ page }) => {
  await page.goto('/')
  await playNow(page)
  await expect(page.getByRole('button', { name: 'Call TOUCH' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem('touch-saved-game-v1'))).toBe(true)
  const before = await page.locator('[data-card]').evaluateAll(els => els.map(e => e.getAttribute('data-card')).sort().join())
  await page.reload()
  await page.getByRole('button', { name: /Continue your game/ }).click()
  await expect(page.getByRole('button', { name: 'Call TOUCH' })).toBeVisible()
  await expect.poll(() => page.locator('[data-card]').evaluateAll(els => els.map(e => e.getAttribute('data-card')).sort().join()), { timeout: 8000 }).toBe(before)
  await leaveTable(page)
  await page.route('**/api/daily/*', route => route.fulfill({ json: { date: 'x', players: 2, winners: 1, top: [{ rank: 1, name: 'Noa', tag: '1234', seconds: 611 }] } }))
  await page.getByRole('button', { name: /Daily deal/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Daily deal' })
  await expect(sheet.locator('.daily-board li')).toHaveText(/Noa.*#1234.*10:11/)
  await expect(sheet).toContainText('2 players')
  await sheet.getByRole('button', { name: 'Play today’s deal' }).click()
  await expect(page.locator('header .mode')).toContainText('Daily deal · Expert')
  await expect(page.getByRole('timer')).toContainText('Best today 10:11')
})
test('winning against the computer records a best time and the result can be shared', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: 'http://127.0.0.1:4183', permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await context.newPage()
  const state = fixture({ players: [personal({ reserve: [19] }), personal({ reserve: [20], stock: [42] })] })
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('touch-saved-game-v1', JSON.stringify({ state: s, difficulty: 'hard', elapsed: 61000, savedAt: Date.now() }))
      sessionStorage.setItem('seeded', '1')
    }
    Object.defineProperty(navigator, 'share', { value: undefined })
  }, state)
  await page.goto('/')
  await page.getByRole('button', { name: /Continue your game/ }).click()
  await pile(page, 'reserve-0').click()
  await pile(page, 'reserve-1').click()
  // The foundations hold a short wave before the result screen.
  await expect(page.locator('.surface.celebrating')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'You win' })).toBeVisible()
  await expect(page.locator('.result-badge').first()).toHaveText('New personal best')
  await expect(page.locator('.result-highlights small')).toContainText('Hard: 1 wins in 1 games')
  // A first win on Hard in about a minute earns three achievements; two of them unlock card backs.
  await expect(page.locator('.achievement-badge')).toHaveText(['★ New achievement! First win', '★ New achievement! Hard beaten · 🎁 Crimson Crown card back',
    '★ New achievement! Quick hands · 🎁 Onyx card back'])
  await page.screenshot({ path: 'test-results/result-highlights.png' })
  await page.getByRole('button', { name: 'Share' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^I beat the TOUCH computer on Hard in 1:0\d \(personal best!\)\. Can you\? https:\/\/touch\.gilmilberg1\.workers\.dev\/TOUCH\/$/)
  expect(await page.evaluate(() => localStorage.getItem('touch-saved-game-v1'))).toBeNull()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(page.locator('main.entry-lobby')).toBeVisible()
  // The first win's gift waits in the TOUCH envelope; it is kept for later here.
  await expect(page.locator('.pack-screen.look-envelope.ready')).toBeVisible()
  await page.locator('.pack-later').click()
  // The lobby reveals each new card back once, in the order they were earned.
  const crimson = page.getByRole('dialog', { name: 'Crimson Crown' })
  await expect(crimson).toContainText('Hard beaten')
  await crimson.getByRole('button', { name: 'Later' }).click()
  await page.getByRole('dialog', { name: 'Onyx' }).getByRole('button', { name: 'Use this deck' }).click()
  await expect(page.locator('.deck-reveal')).toHaveCount(0)
  await expect(page.locator('html')).toHaveClass(/back-onyx/)
  await page.reload()
  await expect(page.locator('main.entry-lobby')).toBeVisible()
  await expect(page.locator('.deck-reveal')).toHaveCount(0)
  await context.close()
})
test('a won daily deal shows the time and posts it to the leaderboard', async ({ page }) => {
  const state = fixture({ players: [personal({ reserve: [19] }), personal({ reserve: [20], stock: [42] })] })
  const posted: unknown[] = []
  await page.route('**/api/daily/*', route => {
    if (route.request().method() === 'POST') posted.push(route.request().postDataJSON())
    return route.fulfill({ json: { date: 'x', players: 1, winners: 1, top: [{ rank: 1, name: 'Ada', tag: '1234', seconds: 95, you: true }], you: { rank: 1, name: 'Ada', tag: '1234', seconds: 95, won: true, you: true } } })
  })
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return
    const d = new Date(), pad = (n: number) => String(n).padStart(2, '0')
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    localStorage.setItem('touch-saved-game-v1', JSON.stringify({ state: s, difficulty: 'expert', elapsed: 95000, daily: date, savedAt: Date.now() }))
    localStorage.setItem('touch-profile', JSON.stringify({ name: 'Ada', tag: '1234' }))
    sessionStorage.setItem('seeded', '1')
  }, state)
  await page.goto('/')
  await page.getByRole('button', { name: /Continue your game/ }).click()
  await expect(page.getByRole('timer')).toContainText('1:35')
  // The player is to move, so the clock runs.
  await expect(page.getByRole('timer')).not.toHaveClass(/paused/)
  await expect(page.getByRole('timer')).toContainText(/1:3[6-9]/, { timeout: 4000 })
  await page.screenshot({ path: 'test-results/daily-clock-running.png' })
  await pile(page, 'reserve-0').click()
  await pile(page, 'reserve-1').click()
  await expect(page.getByRole('heading', { name: 'You win' })).toBeVisible()
  await expect(page.locator('.result-time')).toContainText(/Your time\s*1:3\d/)
  await expect.poll(() => posted.length).toBe(1)
  expect(posted[0]).toMatchObject({ name: 'Ada', tag: '1234', won: true })
  await expect(page.locator('.result-badge').first()).toHaveText('#1 today')
  await page.screenshot({ path: 'test-results/daily-result.png' })
  await page.getByRole('button', { name: 'Leaderboard' }).click()
  await expect(page.getByRole('dialog', { name: 'Daily deal' })).toContainText('Rank #1')
})
test('the daily clock stays paused during the computer\'s turn', async ({ page }) => {
  const state = fixture({ active: 1, players: [personal({ reserve: [11], stock: [42, 43] }), personal({ reserve: [50], stock: [44, 45] })] })
  await page.route('**/api/daily/*', route => route.fulfill({ json: { date: 'x', players: 0, winners: 0, top: [] } }))
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('seeded')) return
    const d = new Date(), pad = (n: number) => String(n).padStart(2, '0')
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    localStorage.setItem('touch-saved-game-v1', JSON.stringify({ state: s, difficulty: 'expert', elapsed: 30000, daily: date, savedAt: Date.now() }))
    localStorage.setItem('touch-preferences-v1', JSON.stringify({ language: 'en', difficulty: 'normal', speed: 2000, orientation: 'auto', tableColor: 'emerald', sound: false }))
    sessionStorage.setItem('seeded', '1')
  }, state)
  await page.goto('/')
  await page.getByRole('button', { name: /Continue your game/ }).click()
  const timer = page.getByRole('timer')
  await expect(timer).toHaveClass(/paused/)
  await expect(timer).toContainText('0:30')
  await expect(page.locator('footer .status strong')).toHaveText('Partner’s turn')
  await page.waitForTimeout(1500)
  await expect(timer).toContainText('0:30')
  await expect(timer).toHaveClass(/paused/)
  await page.screenshot({ path: 'test-results/daily-clock-paused.png' })
})
/** Resume a saved game against the computer from a fixture state. */
async function resume(page: Page, state: GameState, difficulty = 'normal', daily = false, sound = false, tableColor = 'emerald') {
  await page.route('**/api/daily/*', route => route.fulfill({ json: { date: 'x', players: 0, winners: 0, top: [] } }))
  await page.addInitScript(({ s, difficulty, daily, sound, tableColor }) => {
    if (sessionStorage.getItem('seeded')) return
    const d = new Date(), pad = (n: number) => String(n).padStart(2, '0')
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    localStorage.setItem('touch-saved-game-v1', JSON.stringify({ state: s, difficulty, elapsed: 0, daily: daily ? date : undefined, savedAt: Date.now() }))
    localStorage.setItem('touch-preferences-v1', JSON.stringify({ language: 'en', difficulty, speed: 500, orientation: 'auto', tableColor, sound }))
    sessionStorage.setItem('seeded', '1')
  }, { s: state, difficulty, daily, sound, tableColor })
  await page.goto('/')
  await page.getByRole('button', { name: /Continue your game/ }).click()
  await expect(page.getByRole('button', { name: 'Call TOUCH' })).toBeVisible()
}
test('legal destinations light up against the computer and the hint points at a move', async ({ page: p }) => {
  await resume(p, fixture())
  await pile(p, 'reserve-0').click()
  // The queen fits any of the eight empty side piles, nothing else.
  await expect(p.locator('.legal-target')).toHaveCount(8)
  await expect(p.locator('.lane[data-slot="tableau-0"] .vacant')).toHaveClass(/legal-target/)
  // Wait out the double-tap window, which would otherwise lay the queen on an empty pile.
  await p.waitForTimeout(350)
  await pile(p, 'reserve-0').click()
  await expect(p.locator('.legal-target')).toHaveCount(0)
  await p.getByRole('button', { name: 'Hint', exact: true }).click()
  await expect(p.locator('.surface .hint-source')).toHaveCount(1)
  await expect(p.locator('.surface .hint-target')).toHaveCount(1)
  await expect(p.locator('.hint-source [data-slot="reserve-0"]')).toHaveCount(1)
  await expect(p.locator('.surface .hint-source')).toHaveCount(0, { timeout: 5000 })
})
test('no highlights or hints in the daily deal', async ({ page }) => {
  await resume(page, fixture(), 'easy', true)
  await pile(page, 'reserve-0').click()
  await expect(page.locator('.piece.selected')).toHaveCount(1)
  await expect(page.locator('.legal-target')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Hint', exact: true })).toHaveCount(0)
})
test('no hint button on Expert', async ({ page }) => {
  await resume(page, fixture(), 'expert')
  await pile(page, 'reserve-0').click()
  await expect(page.locator('.legal-target')).toHaveCount(8)
  await expect(page.getByRole('button', { name: 'Hint', exact: true })).toHaveCount(0)
})
test('double-tap lays a reserve card only on an empty side pile: never an Ace, never to a foundation or from the tableau', async ({ page: p }) => {
  await open(p, fixture({ players: [personal({ reserve: [11, 0], stock: [42] }), personal({ reserve: [50], stock: [44] })] }))
  // The Ace would only fit a foundation (or break the rules on an empty pile): it shakes and stays.
  await pile(p, 'reserve-0').dblclick()
  await expect(pile(p, 'reserve-0')).toHaveClass(/shake/)
  await expect(pile(p, 'reserve-0')).toHaveAttribute('data-card', '0')
  await expect(p.locator('[data-slot="foundation-0"] .piece')).toHaveCount(0)
  await transfer(p, 'reserve-0', 'foundation-0')
  await expect(pile(p, 'reserve-0')).toHaveAttribute('data-card', '11')
  await pile(p, 'reserve-0').dblclick()
  await expect(p.locator('.lane[data-slot="tableau-0"] .piece')).toHaveAttribute('data-card', '11')
  await expect(p.locator('.piece.selected')).toHaveCount(0)
  // A side pile's card is not a source pile: a double tap moves nothing.
  await pile(p, 'tableau-0').dblclick()
  await expect(p.locator('.lane[data-slot="tableau-0"] .piece')).toHaveAttribute('data-card', '11')
})
test('large card marks can be switched on and stay on after a reload', async ({ page: p }) => {
  await open(p, fixture())
  await expect(p.locator('.card-index').first()).toBeHidden()
  await tableMenu(p)
  await p.getByRole('group', { name: 'Card marks' }).getByRole('button', { name: 'Large' }).click()
  await resumeGame(p)
  await expect(p.locator('[data-slot="reserve-0"] .card-index')).toBeVisible()
  await expect(p.locator('[data-slot="reserve-0"] .card-index')).toHaveText('Q♣︎')
  await p.reload()
  await expect(p.locator('[data-slot="reserve-0"] .card-index')).toBeVisible()
})
test('the computer\'s last placement is marked and the turn coming back glows', async ({ page: p }) => {
  // The computer can only put its jack of hearts on the queen of clubs (nothing loads onto the player), then draws a card that fits nowhere.
  const tableau = [[63], [38], [64], [90], [4], [5], [30], [31]]
  // Record vibrations: the turn buzz must be the last one, not cancelled by the computer's placement cue.
  await p.addInitScript(() => {
    const calls: unknown[] = []
    Object.defineProperty(window, 'vibrations', { value: calls })
    Object.defineProperty(navigator, 'vibrate', { value: (pattern: unknown) => { calls.push(pattern); return true } })
  })
  await resume(p, fixture({ active: 1, tableau, players: [personal({ reserve: [45], stock: [42, 43] }), personal({ reserve: [49], stock: [28, 27] })] }), 'normal', false, true)
  await expect(p.locator('footer .status strong')).toHaveText('Your turn', { timeout: 15000 })
  await expect(p.locator('.seat.turn-arrives')).toHaveCount(1)
  await expect.poll(() => p.evaluate(() => JSON.stringify((window as unknown as { vibrations: unknown[] }).vibrations.at(-1)))).toBe('[35,70,35]')
  const face = p.locator('.lane[data-slot="tableau-0"] .piece[data-card="49"] .card.face')
  const size = () => face.evaluate(el => {
    const { width, height } = el.getBoundingClientRect()
    return [width, height]
  })
  const original = await size()
  const marks = p.locator('.last-move, .last-move-from')
  // New players see the opponent's last move marked by default.
  await expect(marks).toHaveCount(2)
  const toggle = p.getByRole('switch', { name: "Highlight opponent's last move" })
  for (const enabled of [false, true]) {
    await tableMenu(p)
    await expect(toggle).toHaveAttribute('aria-checked', String(!enabled))
    await toggle.click()
    await resumeGame(p)
    await expect(marks).toHaveCount(enabled ? 2 : 0)
    expect(await size()).toEqual(original)
  }
  await expect(p.locator('.lane[data-slot="tableau-0"] .piece[data-card="49"]')).toHaveClass(/last-move/)
  await expect(p.locator('.last-move-from')).toHaveCount(1)
  await expect(p.locator('.seat.turn-arrives')).toHaveCount(0, { timeout: 3000 })
  await p.getByRole('button', { name: 'Me stock, 2 cards' }).click()
  await expect(p.locator('.last-move')).toHaveCount(0)
  await p.reload()
  // The computer setup remembers it for the next game.
  await p.getByRole('button', { name: 'Play now' }).click()
  await expect(toggle).toBeChecked()
})
test('undo on Easy takes back a placement before drawing', async ({ page: p }) => {
  await resume(p, fixture(), 'easy')
  const undo = p.getByRole('button', { name: 'Undo', exact: true })
  await expect(undo).toBeDisabled()
  await transfer(p, 'reserve-0', 'tableau-2')
  await expect(p.locator('.lane[data-slot="tableau-2"] .piece')).toHaveAttribute('data-card', '11')
  await undo.click()
  await expect(pile(p, 'reserve-0')).toHaveAttribute('data-card', '11')
  await expect(p.locator('.lane[data-slot="tableau-2"] .piece')).toHaveCount(0)
  await expect(undo).toBeDisabled()
})
test('the screens slide as one strip; the gold pill narrows to a circle, travels with the screen and opens on arrival; a drag moves the strip; Rewards opens from the top bar', async ({ page }) => {
  await page.goto('./')
  const pill = page.locator('.lobby-nav .nav-pill')
  const fits = async (tab: string) => expect.poll(async () => page.evaluate(id => {
    // Play's pill sits in its well; the other tabs are their own box.
    const tab = document.querySelector(`.lobby-nav [data-tab="${id}"]`)!
    const p = document.querySelector('.lobby-nav .nav-pill')!.getBoundingClientRect(), b = (tab.querySelector('[data-pill-target]') ?? tab).getBoundingClientRect()
    return Math.max(Math.abs(p.x - b.x), Math.abs(p.width - b.width), Math.abs(p.y - b.y), Math.abs(p.height - b.height))
  }, tab)).toBeLessThan(1)
  // The screen in view fills the viewport exactly.
  const inView = (id: string) => expect.poll(async () => page.evaluate(id => {
    const s = document.querySelector(`[data-screen="${id}"]`)!.getBoundingClientRect(), v = document.querySelector('.lobby-viewport')!.getBoundingClientRect()
    return Math.abs(s.x - v.x) + Math.abs(s.width - v.width)
  }, id)).toBeLessThan(1)
  await fits('play')
  await inView('play')
  await expect(page.locator('.lobby-nav .is-lit')).toHaveAttribute('data-tab', 'play')
  const full = (await pill.boundingBox())!
  await page.locator('.lobby-nav [data-tab="club"]').click()
  // Mid-way the pill has narrowed (its true width, so its height stays whole) and is on its way from Play to Club.
  const club = (await page.locator('.lobby-nav [data-tab="club"]').boundingBox())!
  await page.waitForTimeout(150)
  const mid = (await pill.boundingBox())!
  expect(mid.height).toBeGreaterThan(full.height * .9)
  expect(mid.width).toBeLessThan(full.width * .8)
  expect(Math.abs(mid.x - club.x)).toBeGreaterThan(4)
  expect(Math.abs(mid.x - full.x)).toBeGreaterThan(4)
  await page.locator('.lobby-nav [data-tab="progress"]').click()
  await fits('progress')
  await inView('progress')
  await expect(page.locator('.lobby-nav .is-lit')).toHaveAttribute('data-tab', 'progress')
  await expect(page.locator('.lobby-nav [aria-current="page"]')).toHaveAttribute('data-tab', 'progress')
  // A drag to the left moves to the next tab in the bar (the Store), screen and pill together.
  const box = (await page.locator('.lobby-viewport').boundingBox())!
  await page.mouse.move(box.x + box.width * .7, box.y + 300)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width * .7 - i * 16, box.y + 302)
  await page.mouse.up()
  await fits('store')
  await inView('store')
  await expect(page.locator('#lobby-page-title')).toHaveText('Store')
  // A short drag goes back to where it was.
  await page.mouse.move(box.x + box.width * .3, box.y + 300)
  await page.mouse.down()
  for (let i = 1; i <= 2; i++) await page.mouse.move(box.x + box.width * .3 + i * 12, box.y + 301)
  await page.mouse.up()
  await inView('store')
  await expect(page.locator('#lobby-page-title')).toHaveText('Store')
  // Rewards opens from the coin in the top bar: no tab is lit and the pill steps aside until a tab is chosen.
  await page.locator('.entry-rewards').click()
  await expect(page.locator('#lobby-page-title')).toHaveText('Rewards')
  await expect(page.locator('.entry-rewards')).toHaveAttribute('aria-current', 'page')
  await expect(pill).toHaveCSS('opacity', '0')
  await expect(page.locator('.lobby-nav [aria-current="page"]')).toHaveCount(0)
  await page.locator('.lobby-nav [data-tab="play"]').click()
  await fits('play')
  await expect(pill).toHaveCSS('opacity', '1')
})

test('the club holds the daily calendar, progress holds records and achievements, and rewards open in skins', async ({ page }) => {
  await page.route('**/api/daily/*', route => route.fulfill({ json: { date: 'x', players: 0, winners: 0, top: [] } }))
  await page.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return
    const d = new Date(), pad = (n: number) => String(n).padStart(2, '0')
    const day = (back: number) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}` }
    localStorage.setItem('touch-daily-v1', JSON.stringify({ last: day(0), streak: 3, bestStreak: 4, results: { [day(0)]: { won: true, seconds: 300 }, [day(1)]: { won: true, seconds: 280 }, [day(2)]: { won: true, seconds: 400 }, [day(5)]: { won: false, seconds: 900 } } }))
    localStorage.setItem('touch-stats-v1', JSON.stringify({ hard: { played: 5, wins: 3, draws: 0, streak: 1, bestStreak: 2, bestTime: 251 } }))
    localStorage.setItem('touch-achievements-v1', JSON.stringify({ 'first-win': '2026-12-01', 'touch-call': '2026-12-02' }))
    localStorage.setItem('touch-intro-seen', '1')
    sessionStorage.setItem('seeded', '1')
  })
  await page.goto('/')
  // The bar: five fixed slots, Play in the centre, a badge on Progress for the two unseen achievements.
  expect(await page.locator('.lobby-nav > button').evaluateAll(b => b.map(x => x.getAttribute('data-tab')))).toEqual(['club', 'skins', 'play', 'progress', 'store'])
  await expect(page.locator('.lobby-nav [data-tab="progress"] .nav-badge')).toHaveText('2')
  // Club: the Daily Streak panel (three days done, today included), and its board with the streak and the calendar.
  await lobbyTab(page, 'club')
  await expect(page.getByRole('heading', { name: 'Club', level: 1 })).toBeVisible()
  const daily = page.locator('.streak-panel')
  await expect(daily.locator('.streak-day.done')).toHaveCount(3)
  await expect(daily.locator('.streak-day.current')).toHaveCount(0)
  await expect(daily).toContainText('Day 3 of 7')
  await expect(daily).toContainText('Streak 3 · Best 4')
  await daily.getByRole('button', { name: 'Results' }).click()
  const board = page.getByRole('dialog', { name: 'Daily deal' })
  await expect(board.locator('.day-won')).toHaveCount(3)
  await expect(board.locator('.day-lost')).toHaveCount(1)
  await expect(board.locator('.today')).toHaveClass(/day-won/)
  await board.getByRole('button', { name: 'Close dialog' }).click()
  await expect(board).toHaveCount(0)
  // Progress: no cosmetics and no calendar here.
  await lobbyTab(page, 'progress')
  await expect(page.locator('.lobby-nav [data-tab="progress"] .nav-badge')).toHaveCount(0)
  const progress = page.locator('.progress-page')
  await expect(progress.locator('.progress-summary li').first()).toContainText('2/15')
  await expect(progress.locator('.progress-calendar')).toHaveCount(0)
  await expect(progress.locator('.skins-grid')).toHaveCount(0)
  await progress.getByRole('button', { name: 'Records' }).click()
  await expect(progress.locator('.progress-records-list li').nth(2).locator('strong, b')).toHaveText(['Hard', '3', '5', '4:11', '2'])
  await progress.getByRole('button', { name: 'Achievements' }).click()
  await expect(progress.locator('.medal-card.earned')).toHaveCount(2)
  // A medal still to win shows how far along it is: three wins out of ten.
  await expect(progress.locator('.medal-card').filter({ hasText: 'Ten wins' }).locator('.medal-bar b')).toHaveText('3/10')
  await page.screenshot({ path: 'test-results/my-progress.png' })
  // An achievement's reward opens in Skins at that item: Jade is owned (touch-call), so it can be chosen there.
  await progress.getByRole('button', { name: /^Reward: Jade/ }).click()
  await expect(page.locator('.lobby-nav [aria-current="page"]')).toHaveAttribute('data-tab', 'skins')
  const jade = page.locator('.collection [data-item="back:jade"]')
  await expect(jade).toHaveClass(/focus/)
  await jade.getByRole('button').click()
  await page.locator('.model-sheet').getByRole('button', { name: 'Choose' }).click()
  await expect(page.locator('html')).toHaveClass(/back-jade/)
  await expect(jade.getByRole('button')).toHaveAccessibleName(/In use/)
  // A locked item earned by an achievement has a corner lock and says how it opens; it cannot be chosen.
  const onyx = page.locator('.collection [data-item="back:onyx"]')
  await expect(onyx).toHaveClass(/locked/)
  await expect(onyx.locator('.collection-lock')).toBeVisible()
  await onyx.getByRole('button', { name: /Try on/ }).click()
  await expect(page.locator('.model-sheet').getByRole('button', { name: 'Choose' })).toHaveCount(0)
  await page.locator('.model-sheet').getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('html')).toHaveClass(/back-jade/)
  // A locked item that is sold links to it in the store, where it opens in the sheet.
  await page.locator('.collection [data-item="back:silk"] button').click()
  await page.locator('.model-sheet').getByRole('button', { name: 'In the store' }).click()
  await expect(page.locator('.lobby-nav [aria-current="page"]')).toHaveAttribute('data-tab', 'store')
  await expect(page.locator('.store-sheet')).toBeVisible()
  await expect(page.locator('[data-screen]:not([aria-hidden]) .store-tabs [aria-selected="true"]')).toHaveAttribute('data-tab', 'back')
})
test('seven taps on the game version open the hidden card backs without earning their achievements', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: /^About & privacy/ }).click()
  const version = page.locator('.settings-version').filter({ hasText: 'Game version' })
  for (let i = 0; i < 6; i++) await version.click()
  await expect(page.getByText('Hidden card backs unlocked')).toHaveCount(0)
  await version.click()
  await expect(page.getByText('Hidden card backs unlocked')).toBeVisible()
  await page.reload()
  await lobbyTab(page, 'skins')
  await page.locator('.collection-tabs [data-category="back"]').click()
  for (const [item, name] of [['onyx', 'Onyx'], ['jade', 'Jade']] as const) {
    await expect(page.locator(`[data-item="back:${item}"]`)).toHaveClass(/owned/)
    await page.locator(`[data-item="back:${item}"]`).getByRole('button', { name: new RegExp(name) }).click()
    await page.locator('.model-sheet').getByRole('button', { name: 'Choose' }).click()
    await expect(page.locator('html')).toHaveClass(new RegExp('back-' + item))
  }
  expect(await page.evaluate(() => localStorage.getItem('touch-achievements-v1'))).toBeNull()
})
test('TOUCH button skins: the club green is free, the others are locked until owned, and an owned one persists in play', async ({ page }) => {
  await page.goto('/')
  await page.setViewportSize({ width: 360, height: 800 })
  await lobbyTab(page, 'skins')
  // All four kinds are in view at once, with nothing to scroll sideways.
  for (const tile of await page.locator('.collection-tabs [role="tab"]').all()) await expect(tile).toBeInViewport({ ratio: 1 })
  await page.locator('.collection-tabs [data-category="skin"]').click()
  const grid = page.locator('.collection-grid')
  // A TOUCH button is shown as itself, with no felt behind it.
  expect(await grid.locator('[data-item="skin:clubgreen"] .shop-preview').evaluate(el => getComputedStyle(el).backgroundImage + getComputedStyle(el).backgroundColor)).toBe('nonergba(0, 0, 0, 0)')
  // The club green button is the free one; the golden ace is now earned online or bought.
  await expect(grid.locator('[data-item="skin:clubgreen"]')).toHaveClass(/equipped/)
  await expect(grid.locator('[data-item="skin:ace"]')).toHaveClass(/locked/)
  await expect(grid.locator('.collection-item.locked')).toHaveCount(9)
  await expect(page.locator('.collection-count')).toHaveAttribute('aria-label', '1 of 10 TOUCH buttons')
  const sold = ['ace', 'coin', 'crown', 'crystal', 'leather', 'blackgold', 'sapphire', 'chip', 'medallion']
  await ownItems(page, sold.map(value => 'skin:' + value))
  await page.evaluate(() => localStorage.removeItem('touch-wallet-v1'))
  await page.reload()
  await lobbyTab(page, 'skins')
  await page.locator('.collection-tabs [data-category="skin"]').click()
  await expect(grid.locator('.touch-swatch')).toHaveCount(10)
  await expect(grid.locator('.collection-item.locked')).toHaveCount(0)
  for (const value of sold) {
    await grid.locator(`[data-item="skin:${value}"] .collection-open`).click()
    await page.locator('.model-sheet').getByRole('button', { name: 'Choose' }).click()
    await expect(grid.locator(`[data-item="skin:${value}"]`)).toHaveClass(/equipped/)
    const art = await grid.locator(`[data-item="skin:${value}"] .touch-swatch`).evaluate(async el => {
      const image = new Image()
      image.src = getComputedStyle(el).backgroundImage.slice(5, -2)
      await image.decode()
      return image.naturalWidth
    })
    expect(art).toBeGreaterThan(100)
  }
  // The last one equipped, the silver medallion, is the button in play.
  const medallion = await grid.locator('.skin-medallion').evaluate(el => getComputedStyle(el).backgroundImage)
  await open(page, fixture({}))
  await expect(page.locator('button.gold.touch')).toHaveCSS('background-image', medallion)
})
test('light graphics: chosen in settings, automatic on a 720p phone, and the photo table keeps its perspective', async ({ browser }) => {
  const prefs = (graphics?: string) => JSON.stringify({ language: 'en', difficulty: 'normal', speed: 500, orientation: 'auto', tableColor: 'photo', sound: false, ...(graphics ? { graphics } : {}) })
  // A Redmi 13C-class screen: 360 CSS pixels at ratio 2 is 720 physical pixels, so "Auto" turns light on.
  const phone = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, baseURL: 'http://127.0.0.1:4183' })
  const p = await phone.newPage()
  await p.addInitScript(v => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('touch-preferences-v1', v); sessionStorage.setItem('seeded', '1') } }, prefs())
  await p.goto('/')
  await expect(p.locator('html')).toHaveClass(/\blite\b/)
  await playNow(p)
  // No opening deal in light graphics: the table is ready at once, and photo-table piles have no skew.
  await expect(p.locator('.opening-card')).toHaveCount(0)
  const skews = () => p.locator('.room.table-photo .surface :is(.lane, .foundation-slot, .personal-pile)').evaluateAll(els => els.map(el => new DOMMatrix(getComputedStyle(el).transform)).filter(m => !m.isIdentity).map(m => Math.abs(m.b) + Math.abs(m.c)))
  // Light graphics keep the table's perspective: the piles stay skewed like the table.
  await expect.poll(async () => (await skews()).length).toBeGreaterThan(0)
  expect(Math.max(...await skews())).toBeGreaterThan(0.01)
  const shadow = await p.locator('.surface .face-art').first().evaluate(el => getComputedStyle(el).boxShadow)
  expect(shadow.split('px').length).toBeLessThan(6)
  await phone.close()
  // A desktop window stays on full graphics; choosing Light in Settings switches it on.
  const page = await browser.newPage({ baseURL: 'http://127.0.0.1:4183' })
  await page.addInitScript(v => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('touch-preferences-v1', v); sessionStorage.setItem('seeded', '1') } }, prefs())
  await page.goto('/')
  await expect(page.locator('html')).not.toHaveClass(/\blite\b/)
  await page.getByRole('button', { name: 'Settings' }).click()
  const graphics = page.getByRole('group', { name: 'Graphics' })
  await expect(graphics.getByRole('button', { name: 'Auto' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Full graphics are on.')).toBeVisible()
  await graphics.getByRole('button', { name: 'Light' }).click()
  await expect(page.locator('html')).toHaveClass(/\blite\b/)
  await expect(page.getByText(/Light graphics are on/)).toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/\blite\b/)
  await page.close()
})
/** The drawn card 5♥ with a legal side pile (6♠ on tableau 1), an illegal one (6♦ on tableau 0), the opponent's reserve 6♥. */
const fastDragGame = () => {
  const tableau = emptySlots(); tableau[0] = [18]; tableau[1] = [5]
  return fixture({ tableau, phase: 'drawn', players: [personal({ stock: [42], drawn: 43 }), personal({ reserve: [44], stock: [45] })] })
}
/** A machine-fast one-finger drag (no time between steps) from the drawn card to a point over a pile. */
async function fastTouchDrag(page: Page, to: string) {
  const a = (await pile(page, 'drawn-0').boundingBox())!, b = (await page.locator(`[data-slot="${to}"]`).last().boundingBox())!
  const x = a.x + a.width / 2, y = a.y + a.height / 2, u = b.x + b.width / 2, v = b.y + b.height / 2
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (u - x) * i / 6, y: y + (v - y) * i / 6 }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}
for (const [to, lands] of [['tableau-1', 'tableau-1'], ['reserve-1', 'reserve-1'], ['tableau-0', 'waste-0']] as const)
  test(`a fast drag of the drawn card that lifts over ${to} ${to === lands ? 'places it there' : 'is a flick to the waste (not allowed there)'}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, baseURL: 'http://127.0.0.1:4183' })
    const p = await context.newPage()
    await open(p, fastDragGame())
    await expect(pile(p, 'drawn-0')).toBeVisible()
    await fastTouchDrag(p, to)
    await expect(pile(p, lands)).toHaveAttribute('data-card', '43')
    await expect(pile(p, 'drawn-0')).toHaveCount(0)
    await context.close()
  })
test('a quick upward flick discards the drawn card', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, baseURL: 'http://127.0.0.1:4183' })
  const p = await context.newPage()
  await open(p, fixture({ players: [personal({ stock: [42, 43] }), personal({ reserve: [50], stock: [44] })] }))
  await p.getByRole('button', { name: 'Me stock, 2 cards' }).click()
  const drawn = pile(p, 'drawn-0')
  await expect(drawn).toBeVisible()
  const box = (await drawn.boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x + 3, y - 40, { steps: 2 })
  await p.mouse.move(x + 5, y - 110, { steps: 2 })
  await p.mouse.up()
  await expect(pile(p, 'waste-0')).toHaveAttribute('data-card', '43')
  await expect(p.getByRole('status')).toContainText('Partner’s turn')
  await context.close()
})
test('a flick still discards when the finger rested on the card first', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, baseURL: 'http://127.0.0.1:4183' })
  const p = await context.newPage()
  await open(p, fixture({ players: [personal({ stock: [42, 43] }), personal({ reserve: [50], stock: [44] })] }))
  await p.getByRole('button', { name: 'Me stock, 2 cards' }).click()
  const drawn = pile(p, 'drawn-0')
  await expect(drawn).toBeVisible()
  const box = (await drawn.boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.waitForTimeout(600)
  await p.mouse.move(x + 2, y - 30, { steps: 2 })
  await p.mouse.move(x + 4, y - 90, { steps: 2 })
  await p.mouse.up()
  await expect(pile(p, 'waste-0')).toHaveAttribute('data-card', '43')
  await context.close()
})
test('a slow drag of the drawn card to an empty spot is not a discard', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, baseURL: 'http://127.0.0.1:4183' })
  const p = await context.newPage()
  await open(p, fixture({ players: [personal({ stock: [42, 43] }), personal({ reserve: [50], stock: [44] })] }))
  await p.getByRole('button', { name: 'Me stock, 2 cards' }).click()
  const drawn = pile(p, 'drawn-0')
  await expect(drawn).toBeVisible()
  const box = (await drawn.boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  await p.mouse.move(x, y)
  await p.mouse.down()
  for (let i = 1; i <= 12; i++) { await p.mouse.move(x, y - i * 10); await p.waitForTimeout(40) }
  await p.waitForTimeout(250)
  await p.mouse.up()
  await expect(pile(p, 'drawn-0')).toHaveAttribute('data-card', '43')
  await expect(pile(p, 'waste-0')).not.toHaveAttribute('data-card', '43')
  await context.close()
})
test('double-tap puts a reserve card on the first empty side pile, and shakes when no pile is empty', async ({ page: p }) => {
  // The queen of clubs goes to the one empty pile; then the jack of hearts, which fits two black queens, has no empty pile.
  const tableau = [[12], [38], [63], [37], [4], [5], [], [18]]
  await open(p, fixture({ tableau, players: [personal({ reserve: [49, 11], stock: [42] }), personal({ reserve: [50], stock: [44] })] }))
  await pile(p, 'reserve-0').dblclick()
  await expect(p.locator('.lane[data-slot="tableau-6"] .piece')).toHaveAttribute('data-card', '11')
  await expect(pile(p, 'reserve-0')).toHaveAttribute('data-card', '49')
  await pile(p, 'reserve-0').dblclick()
  await expect(pile(p, 'reserve-0')).toHaveClass(/shake/)
  await expect(pile(p, 'reserve-0')).toHaveAttribute('data-card', '49')
})
test('the lobby has no stripes over the picture and animates in only on the first visit', async ({ page }) => {
  await page.goto('/')
  const lobby = page.locator('main.entry-lobby')
  await expect(lobby).toHaveClass(/entry-first/)
  expect(await lobby.evaluate(el => getComputedStyle(el, '::before').backgroundImage)).toContain('linear-gradient')
  expect(await lobby.evaluate(el => getComputedStyle(el, '::before').backgroundImage)).not.toContain('svg')
  await playNow(page)
  await leaveTable(page)
  await expect(lobby).toBeVisible()
  await expect(lobby).not.toHaveClass(/entry-first/)
})
test('every screen change fades the old screen at once, then brings the new one in', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const log: string[] = (window as unknown as { motions: string[] }).motions = []
    new MutationObserver(() => {
      const { leave } = document.documentElement.dataset
      if (leave && log[log.length - 1] !== leave) log.push(leave)
      if (!leave && log.length && log[log.length - 1] !== '') log.push('')
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-leave'] })
  })
  const motions = async () => (await page.evaluate(() => (window as unknown as { motions: string[] }).motions)).filter(Boolean)
  await page.getByRole('button', { name: /Learn to play/ }).click()
  await page.locator('header').getByRole('button', { name: 'Leave the tutorial' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.locator('.settings-sheet')).toBeVisible()
  await closeSettings(page)
  await expect(page.locator('.settings-sheet')).toHaveCount(0)
  await playNow(page)
  await leaveTable(page)
  await expect(page.locator('main.entry-lobby')).toBeVisible()
  expect(await motions()).toEqual(['push', 'back', 'close', 'table', 'back'])
  // The old screen reacts in the frame of the tap: it is already leaving right after the click.
  await page.getByRole('button', { name: 'Play now' }).click()
  const leaving = await page.evaluate(() => {
    (document.querySelector('.computer-setup .settings-done') as HTMLElement).click()
    return document.documentElement.dataset.leave
  })
  expect(leaving).toBe('table')
})
test('a new game deals both sides at once in under a second', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const w = window as unknown as { dealt?: number; started?: number }
    new MutationObserver(() => {
      const busy = !!document.querySelector('.opening-pack')
      if (busy && w.started === undefined) w.started = performance.now()
      if (!busy && w.started !== undefined && w.dealt === undefined) w.dealt = performance.now() - w.started
    }).observe(document.body, { subtree: true, childList: true })
  })
  await playNow(page)
  await page.waitForFunction(() => (window as unknown as { dealt?: number }).dealt !== undefined)
  const dealt = await page.evaluate(() => (window as unknown as { dealt: number }).dealt)
  expect(dealt).toBeLessThan(1100)
  await expect(page.locator('.opening-card')).toHaveCount(0)
})
test('the lobby buttons stay put with an unfinished game, which shows as one chip', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const before = await page.locator('.entry-primary').boundingBox()
  // A returning player: the one-minute intro is no longer offered in the same place.
  await page.evaluate(state => { localStorage.setItem('touch-intro-seen', '1'); localStorage.setItem('touch-saved-game-v1', JSON.stringify({ state, difficulty: 'normal', elapsed: 120000, savedAt: Date.now() })) }, fixture({}))
  await page.reload()
  await expect(page.locator('.entry-chip')).toHaveCount(1)
  await expect(page.getByRole('button', { name: /Continue your game/ })).toBeVisible()
  expect(await page.locator('.entry-primary').boundingBox()).toEqual(before)
  await expect(page.locator('.entry-record')).toHaveCount(0)
  const chip = await page.locator('.entry-chip').boundingBox()
  expect(chip!.width).toBeLessThan(230)
  await page.getByRole('button', { name: 'Dismiss' }).click()
  await expect(page.locator('.entry-chip')).toHaveCount(0)
})
for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test(`the table menu holds the table's settings and scrolls to its last option at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await open(page, fixture({}))
    await tableMenu(page)
    const dialog = page.locator('dialog.game-dialog')
    await expect(dialog.getByRole('button', { name: 'Resume game' })).toBeVisible()
    await expect(dialog.getByRole('switch', { name: 'Sound', exact: true })).toBeVisible()
    await expect(dialog.getByRole('switch', { name: 'Vibration' })).toBeVisible()
    await expect(dialog.getByRole('group', { name: 'Card marks' })).toBeVisible()
    await expect(dialog.getByRole('group', { name: 'Graphics' })).toBeVisible()
    // Lobby-only settings stay out of the game.
    await expect(dialog.getByLabel('Layout')).toHaveCount(0)
    await expect(dialog.getByRole('group', { name: 'Language' })).toHaveCount(0)
    const options = page.locator('.menu-options button')
    await expect(options.first()).toHaveText('Customize table')
    const box = (await dialog.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 400)
    await expect(options.last()).toBeInViewport({ ratio: 1 })
    await options.getByText('Rules', { exact: true }).click()
    await expect(dialog.getByRole('button', { name: 'Guided tutorial' })).toBeVisible()
    // Back from the rules returns to the menu, and Resume closes it.
    await dialog.getByRole('button', { name: 'Back', exact: true }).click()
    await resumeGame(page)
    await expect(dialog).not.toBeVisible()
    // Restarting asks first; Cancel keeps the round.
    await tableMenu(page, 'Restart game')
    await expect(dialog).toContainText('A new deal will replace this round.')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).not.toBeVisible()
  })
}
test('in the Android app the lobby waits for the opening picture to fade, then enters under the same title', async ({ page }) => {
  await page.addInitScript(() => { (window as unknown as { TouchAndroid: object }).TouchAndroid = {} })
  await page.goto('/', { waitUntil: 'load' })
  const lobby = page.locator('main.entry-lobby')
  await expect(lobby).toHaveClass(/entry-wait/)
  await expect(page.locator('.entry-wordmark b')).toBeVisible()
  await expect(page.locator('.entry-wordmark small')).toHaveText('PREPARING YOUR TABLE')
  await expect(lobby).toHaveClass(/entry-first/, { timeout: 2000 })
  await expect(page.locator('.entry-primary')).toHaveCSS('animation-name', 'entry-rise')
})

test('the table is repainted in full once it settles after a move, and cards fly on whole pixels in 2D', async ({ page }) => {
  await page.goto('/')
  await playNow(page)
  await expect(page.getByRole('button', { name: 'Call TOUCH' })).toBeVisible()
  const veil = page.locator('.surface > .repaint-veil')
  await expect(veil).toHaveCount(1)
  // The veil is invisible: a 1/255 black tint under everything on the table.
  await expect(veil).toHaveCSS('background-color', 'rgba(0, 0, 0, 0.004)')
  await expect(veil).toHaveCSS('z-index', '-1')
  const before = await veil.getAttribute('data-pass')
  const flights: string[] = []
  await page.exposeFunction('flight', (transform: string) => flights.push(transform))
  await page.evaluate(() => new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
    const card = node as HTMLElement
    if (card.classList?.contains('flying-card')) {
      const style = card.style
      ;(window as unknown as { flight: (s: string) => void }).flight([style.left, style.top, String(card.getAnimations()[0]?.effect && (card.getAnimations()[0].effect as KeyframeEffect).getKeyframes()[0].transform)].join(' '))
    }
  }))).observe(document.body, { subtree: true, childList: true }))
  await page.locator('button[data-stock="0"]').click()
  await expect.poll(() => veil.getAttribute('data-pass')).not.toBe(before)
  expect(flights.length).toBeGreaterThan(0)
  for (const flight of flights) {
    expect(flight).toMatch(/^-?\d+px -?\d+px translate\(-?\d+px, ?-?\d+px\) scale\(/)
    expect(flight).not.toMatch(/perspective|rotateY/)
  }
})

test('the lobby keeps short one-line actions, and settings are one list that saves as it goes, with privacy under About', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 662 })
  await page.goto('/')
  // Without the room server the lobby has two actions; with it, four (checked in room-e2e).
  await expect(page.locator('.entry-actions .round-label')).toHaveText(['Play now', 'Learn'])
  await expect(page.getByRole('button', { name: 'Learn to play' })).toBeVisible()
  await expect(page.locator('.entry-foot')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Privacy' })).toHaveCount(0)
  // Every label stays on one line.
  for (const label of await page.locator('.entry-actions .round-label').all()) {
    const box = (await label.boundingBox())!
    expect(box.height).toBeLessThan(30)
  }
  // The bottom bar does not cover the lobby's actions.
  const nav = (await page.locator('.lobby-nav').boundingBox())!
  expect((await page.locator('.entry-actions').boundingBox())!.y + (await page.locator('.entry-actions').boundingBox())!.height).toBeLessThanOrEqual(nav.y + 1)
  await page.getByRole('button', { name: 'Settings' }).click()
  const sheet = page.getByRole('dialog', { name: 'Settings' })
  // Only sound, card marks, graphics, language, layout and About: no cosmetics, no computer options, no Done.
  await expect(sheet.getByRole('switch', { name: 'Sound', exact: true })).toHaveAttribute('aria-checked', 'true')
  await expect(sheet.getByRole('switch', { name: 'Vibration' })).toHaveAttribute('aria-checked', 'true')
  await expect(sheet.getByRole('group', { name: 'Card marks' })).toBeVisible()
  await expect(sheet.getByRole('group', { name: 'Graphics' })).toBeVisible()
  await expect(sheet.getByRole('group', { name: 'Language' })).toBeVisible()
  await expect(sheet.getByLabel('Layout')).toBeVisible()
  await expect(sheet.getByRole('group', { name: 'Computer difficulty' })).toHaveCount(0)
  await expect(sheet.locator('.color-swatch, .touch-swatch')).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Done' })).toHaveCount(0)
  await expect(sheet).toContainText('SAVED AUTOMATICALLY')
  await sheet.getByRole('switch', { name: 'Sound', exact: true }).click()
  await expect(sheet.getByRole('switch', { name: 'Sound', exact: true })).toHaveAttribute('aria-checked', 'false')
  // Vibration is its own switch now.
  await expect(sheet.getByRole('switch', { name: 'Vibration' })).toHaveAttribute('aria-checked', 'true')
  await sheet.getByRole('button', { name: /^About & privacy/ }).click()
  await expect(sheet.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', /privacy\.html$/)
  await expect(sheet.getByRole('link', { name: 'Download for Android' })).toBeVisible()
  await expect(sheet.locator('.build-version')).not.toBeEmpty()
  await sheet.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(sheet.getByRole('button', { name: /^About & privacy/ })).toBeFocused()
  await closeSettings(page)
  await expect(sheet).toHaveCount(0)
  // Saved without a Done button.
  await page.reload()
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(sheet.getByRole('switch', { name: 'Sound', exact: true })).toHaveAttribute('aria-checked', 'false')
})
test('in a daily deal on a phone the round menu icon stays in view, and the header clears a camera cutout', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  // The Android app passes the cutout as --app-inset-top; 32 px stands in for a phone's camera.
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.documentElement.style.setProperty('--app-inset-top', '32px')))
  await page.goto('/')
  await page.locator('.daily-medal').click()
  await page.getByRole('button', { name: 'Play today’s deal' }).click()
  await expect(page.locator('header .daily-clock')).toBeVisible()
  const menu = page.getByRole('button', { name: 'Table menu' })
  await expect(menu).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  // On a phone the clock is only the time.
  await expect(page.locator('header .daily-clock small')).toBeHidden()
  for (const part of [menu, page.locator('header .brand'), page.locator('header .daily-clock')]) expect((await part.boundingBox())!.y).toBeGreaterThanOrEqual(32)
  await menu.click()
  await expect(page.locator('.menu-options button')).toHaveText(['Customize table', 'Rules', 'Restart game', 'Leave game'])
})

test('a drawn face card keeps its corner index clear of the selection ring on a phone', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const p = await context.newPage()
  // The queen of spades (37) is drawn: on narrow cards the ring used to hide the top of its "Q".
  await open(p, fixture({ phase: 'drawn', players: [personal({ reserve: [10], waste: [21], stock: [42], drawn: 37 }), personal({ reserve: [50], stock: [44] })] }))
  const drawn = pile(p, 'drawn-0')
  await expect(drawn).toHaveClass(/selected/)
  const inset = await drawn.evaluate(e => {
    const card = e.getBoundingClientRect(), art = e.querySelector('img')!.getBoundingClientRect()
    return Math.min(art.left - card.left, art.top - card.top, card.right - art.right, card.bottom - art.bottom)
  })
  expect(inset).toBeGreaterThanOrEqual(2)
  // Once the table settles it is repainted, lanes that scroll (their own layers) included.
  const veil = p.locator('.repaint-veil')
  const before = await veil.getAttribute('data-pass')
  await p.locator('.surface').click({ position: { x: 5, y: 5 } })
  await expect(veil).not.toHaveAttribute('data-pass', before ?? '')
  await context.close()
})

test('a completed foundation lies closed: its King turns face down', async ({ page: p }) => {
  const clubs = Array.from({ length: 13 }, (_, i) => i), diamonds = Array.from({ length: 12 }, (_, i) => 13 + i)
  await open(p, fixture({ foundations: [clubs, diamonds, [], [], [], [], [], []],
    players: [personal({ reserve: [30, 25], stock: [42] }), personal({ reserve: [50], stock: [44] })] }))
  // Complete when the table appears: closed at once.
  const done = p.locator('[data-slot="foundation-0"] .piece.closed')
  await expect(done).toHaveAttribute('data-card', '12')
  await expect(done.locator('svg.back')).toBeVisible()
  await expect(done.locator('.closed-turn')).not.toHaveClass(/turning/)
  await expect(done).toHaveAccessibleName(/complete/)
  // The King of diamonds completes the second pile during play: it lands, then turns over.
  await transfer(p, 'reserve-0', 'foundation-1')
  const closing = p.locator('[data-slot="foundation-1"] .piece.closed')
  await expect(closing).toHaveAttribute('data-card', '25')
  await expect(closing.locator('.closed-turn')).toHaveClass(/turning/)
  await expect(closing.locator('.closed-face')).toBeHidden({ timeout: 3000 })
  await expect(closing.locator('svg.back')).toBeVisible()
})

test('on the Mahogany room table every pile takes a touch, and a card drags from a side lane onto another', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    const c = (rank: number, suit: number) => suit * 13 + rank - 1
    // No foundation move anywhere, so the computer has nothing to call; 8 of clubs may go on 9 of hearts.
    const tableau = [[c(8, 0)], [c(5, 2)], [c(10, 1)], [c(4, 1)], [c(2, 2)], [c(9, 3)], [c(6, 2)], [c(13, 0)]]
    await resume(page, fixture({ tableau, players: [personal({ reserve: [c(13, 1)], stock: [c(3, 0), c(3, 1)] }), personal({ reserve: [c(12, 2)], stock: [c(3, 3)] })] }),
      'normal', false, false, 'photo')
    // The piles lie in the photo's perspective, while their layout boxes stay elsewhere: a touch must reach the pile.
    const misses = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.surface .lane, .surface .foundation-slot, .surface .personal-pile .cell > :is(button, .piece)')]
      .flatMap(el => {
        const box = (el.querySelector('.piece:last-of-type, .vacant') ?? el).getBoundingClientRect()
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        const want = el.closest<HTMLElement>('[data-slot]')?.dataset.slot ?? 'stock-' + el.dataset.stock
        const got = hit?.closest<HTMLElement>('[data-slot]')?.dataset.slot ?? (hit?.closest<HTMLElement>('[data-stock]') ? 'stock-' + hit.closest<HTMLElement>('[data-stock]')!.dataset.stock : hit?.className)
        return got === want ? [] : [want + ' -> ' + got]
      }))
    expect(misses).toEqual([])
    const from = (await pile(page, 'tableau-0').boundingBox())!, to = (await pile(page, 'tableau-5').boundingBox())!
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    for (let i = 1; i <= 10; i++) await page.mouse.move(from.x + (to.x - from.x) * i / 10 + from.width / 2, from.y + (to.y - from.y) * i / 10 + from.height / 2)
    await page.mouse.up()
    await expect(page.locator('.lane[data-slot="tableau-5"] [data-card]')).toHaveCount(2)
    await expect(page.locator('.lane[data-slot="tableau-0"] [data-card]')).toHaveCount(0)
  } finally { await context.close() }
})

/**
 * On the photo table, records where every deal and flight copy lands (its box and the last keyframe), and
 * gives the page `placeOf(el)`: an element's box size, on-screen bounding box and the linear part of the
 * transforms of it and its ancestors (the pile's perspective).
 */
async function watchCopies(page: Page) {
  await page.addInitScript(() => {
    type Landing = { cls: string; width: number; height: number; first: string; last: string }
    const w = window as unknown as { landed: Landing[]; placeOf: (el: Element) => unknown }
    w.landed = []
    const animate = Element.prototype.animate
    Element.prototype.animate = function (keyframes, options) {
      const el = this as HTMLElement
      if (el.matches?.('.opening-card, .flying-card') && Array.isArray(keyframes))
        w.landed.push({ cls: el.className, width: el.offsetWidth, height: el.offsetHeight, first: String(keyframes[0]?.transform), last: String(keyframes.at(-1)?.transform) })
      return animate.call(this, keyframes, options)
    }
    w.placeOf = (el: Element) => {
      const surface = el.closest('.surface')
      let m = new DOMMatrixReadOnly()
      for (let n: Element | null = el; n && n !== surface; n = n.parentElement) {
        const t = getComputedStyle(n).transform
        if (t && t !== 'none') m = new DOMMatrixReadOnly(t).multiply(m)
      }
      const r = el.getBoundingClientRect()
      return { width: (el as HTMLElement).offsetWidth, height: (el as HTMLElement).offsetHeight, box: [r.x, r.y, r.width, r.height], linear: [m.a, m.b, m.c, m.d] }
    }
  })
}
type Place = { width: number; height: number; box: number[]; linear: number[] }
/** The on-screen bounding box and linear part of a copy drawn with `matrix(...)` in a `width` x `height` box. */
function copyPlace(width: number, height: number, transform: string): Place {
  const [a, b, c, d, e, f] = transform.match(/matrix\(([^)]*)\)/)![1].split(',').map(Number)
  const xs = [0, a * width, c * height, a * width + c * height].map(x => x + e)
  const ys = [0, b * width, d * height, b * width + d * height].map(y => y + f)
  return { width, height, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)], linear: [a, b, c, d] }
}
/** Whether a copy lies exactly over a card: the same box, the same tilt and size, the same place (within a pixel). */
const sameCard = (copy: Place, card: Place) =>
  copy.width === card.width && copy.height === card.height &&
  copy.linear.every((n, i) => Math.abs(n - card.linear[i]) < 0.01) &&
  copy.box.every((n, i) => Math.abs(n - card.box[i]) < 1)

test('on the Mahogany room table the deal and the flights draw each card with its own tilt and size, and land exactly on it', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    await watchCopies(page)
    await page.addInitScript(() => localStorage.setItem('touch-preferences-v1', JSON.stringify({ language: 'en', difficulty: 'normal', speed: 2000, orientation: 'auto', tableColor: 'photo', sound: false })))
    // A fixed deal where the player draws first and nothing goes to a foundation, so the test never waits on the computer.
    // The opening deal plays on a full table (48 cards each), so all 104 cards are placed: kings on the pile ends, aces deep in the stocks.
    const c = (rank: number, suit: number, deck = 0) => deck * 52 + suit * 13 + rank - 1
    const tableau = [[c(5, 2)], [c(9, 3)], [c(3, 1)], [c(11, 0)], [c(7, 1)], [c(12, 2)], [c(8, 0)], [c(10, 3)]]
    const aces = [0, 1].flatMap(deck => [0, 1, 2, 3].map(suit => c(1, suit, deck)))
    const used = new Set([...tableau.flat(), ...aces, c(13, 0), c(13, 0, 1), c(13, 1), c(13, 1, 1)])
    const free = [...Array(104).keys()].filter(i => !used.has(i))
    const take = (n: number) => free.splice(0, n)
    const state = fixture({ tableau, players: [
      personal({ reserve: [c(13, 0), ...take(9), c(13, 0, 1)], stock: [c(13, 1), ...take(17), ...aces.slice(0, 4), ...take(14), c(13, 1, 1)] }),
      personal({ reserve: take(11), stock: [...take(18), ...aces.slice(4), ...take(15)] }),
    ] })
    await page.addInitScript((initial: GameState) => {
      const NativeWorker = Worker
      window.Worker = class extends NativeWorker {
        override postMessage(request: TableRequest) {
          super.postMessage(request.kind === 'start' && request.mode === 'computer' ? { ...request, initial } : request)
        }
      }
    }, state)
    await page.goto('/')
    await playNow(page)
    await expect(page.getByRole('button', { name: 'Call TOUCH' })).toBeVisible()
    await expect(page.locator('.opening-card, .opening-pack')).toHaveCount(0)
    const { landed, cards } = await page.evaluate(() => {
      const w = window as unknown as { landed: { cls: string; width: number; height: number; first: string; last: string }[]; placeOf: (el: Element) => unknown }
      return { landed: w.landed, cards: [...document.querySelectorAll('.surface .piece, .surface [data-stock] .visual')].map(el => w.placeOf(el)) }
    }) as { landed: { cls: string; width: number; height: number; first: string; last: string }[]; cards: Place[] }
    const dealt = landed.filter(l => l.cls.includes('opening-card'))
    // Eight tableau cards (each flown face down, then turned up) and the two reserves.
    expect(dealt.length).toBeGreaterThanOrEqual(18)
    for (const copy of dealt) {
      // Drawn in table units through the photo's perspective, never as a flat screen-sized rectangle.
      expect(copy.width).toBeGreaterThanOrEqual(100)
      expect(copy.first).toMatch(/^matrix\(/)
      const at = copyPlace(copy.width, copy.height, copy.last)
      expect(Math.abs(at.linear[0])).toBeLessThan(0.6)
      expect(cards.some(card => sameCard(at, card)), JSON.stringify(at)).toBe(true)
    }

    // A draw: the card turns up over the stock and lands exactly on the drawn card (with its small turn).
    await page.evaluate(() => { (window as unknown as { landed: unknown[] }).landed.length = 0 })
    await page.locator('button[data-stock="0"]').click()
    await expect(page.locator('.drawn [data-card]')).toHaveCount(1)
    await expect(page.locator('.flying-card')).toHaveCount(0)
    const draw = await page.evaluate(() => {
      const w = window as unknown as { landed: { cls: string; width: number; height: number; first: string; last: string }[]; placeOf: (el: Element) => unknown }
      return { landed: w.landed, card: w.placeOf(document.querySelector('.drawn .visual')!) }
    }) as { landed: { cls: string; width: number; height: number; first: string; last: string }[]; card: Place }
    const flight = draw.landed.find(l => l.cls === 'flying-card' && sameCard(copyPlace(l.width, l.height, l.last), draw.card))
    expect(flight, JSON.stringify(draw)).toBeDefined()
  } finally { await context.close() }
})

test('on the Mahogany room table a dragged card looks like the card itself, moved with the finger', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    await watchCopies(page)
    const c = (rank: number, suit: number) => suit * 13 + rank - 1
    const tableau = [[c(8, 0)], [c(5, 2)], [c(10, 1)], [c(4, 1)], [c(2, 2)], [c(9, 3)], [c(6, 2)], [c(13, 0)]]
    await resume(page, fixture({ tableau, players: [personal({ reserve: [c(13, 1)], stock: [c(3, 0), c(3, 1)] }), personal({ reserve: [c(12, 2)], stock: [c(3, 3)] })] }),
      'normal', false, false, 'photo')
    // The table slides in when it opens: measure once it has settled.
    await expect.poll(() => page.evaluate(() => document.querySelector('.surface')!.getAnimations().length)).toBe(0)
    const source = await page.evaluate(() => (window as unknown as { placeOf: (el: Element) => unknown }).placeOf(document.querySelector('[data-slot="tableau-1"] .piece .visual')!)) as Place
    const [x, y] = [source.box[0] + source.box[2] / 2, source.box[1] + source.box[3] / 2]
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 20, y - 10, { steps: 4 })
    await page.mouse.move(x + 60, y - 40, { steps: 6 })
    const ghost = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('.ghost')!
      return { width: el.offsetWidth, height: el.offsetHeight, transform: getComputedStyle(el).transform }
    })
    const carried = copyPlace(ghost.width, ghost.height, ghost.transform)
    expect(sameCard(carried, { ...source, box: [source.box[0] + 60, source.box[1] - 40, source.box[2], source.box[3]] }), JSON.stringify({ carried, source })).toBe(true)
    // Let go on the table away from any pile: the card flies back from where it was let go, onto itself.
    await page.evaluate(() => { (window as unknown as { landed: unknown[] }).landed.length = 0 })
    await page.mouse.up()
    await expect(page.locator('.flying-card')).toHaveCount(0)
    const back = await page.evaluate(() => (window as unknown as { landed: { cls: string; width: number; height: number; first: string; last: string }[] }).landed.filter(l => l.cls === 'flying-card'))
    expect(back.length).toBe(1)
    const start = copyPlace(back[0].width, back[0].height, back[0].first)
    const centre = (p: Place) => [p.box[0] + p.box[2] / 2, p.box[1] + p.box[3] / 2]
    centre(start).forEach((n, i) => expect(Math.abs(n - centre(carried)[i])).toBeLessThan(1))
    const rest = await page.evaluate(() => (window as unknown as { placeOf: (el: Element) => unknown }).placeOf(document.querySelector('[data-slot="tableau-1"] .piece .visual')!)) as Place
    expect(sameCard(copyPlace(back[0].width, back[0].height, back[0].last), source), JSON.stringify({ last: copyPlace(back[0].width, back[0].height, back[0].last), source })).toBe(true)
    expect(sameCard(rest, source)).toBe(true)
  } finally { await context.close() }
})

test('club preview opens mid-game and plays independently of the saved round', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.addInitScript(() => localStorage.setItem('touch-saved-game-v1', 'original saved round'))
  await page.goto('/?preview=club')
  await expect(page.locator('.club-preview .foundation-slot')).toHaveCount(8)
  await expect(page.locator('.lane[data-slot="tableau-2"] .piece')).toHaveCount(4)
  await transfer(page, 'tableau-0', 'foundation-1')
  await expect(pile(page, 'foundation-1')).toHaveAttribute('data-card', '15')
  await transfer(page, 'reserve-0', 'tableau-0')
  await page.locator('button[data-stock="0"]').click()
  await page.getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(page.locator('footer .status strong')).toHaveText('Partner’s turn')
  await expect(page.locator('footer .status strong')).toHaveText('Your turn', { timeout: 20000 })
  expect(await page.evaluate(() => localStorage.getItem('touch-saved-game-v1'))).toBe('original saved round')
})

test('on the Mahogany room table every face is the original artwork exactly as drawn, covered cards with a readable index', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    const c = (rank: number, suit: number) => suit * 13 + rank - 1
    const tableau = [[c(7, 1), c(6, 2), c(5, 1)], [c(13, 1)], [c(9, 3)], [c(13, 2)], [c(3, 1)], [c(5, 3)], [c(10, 0)], [c(9, 1)]]
    await resume(page, fixture({ tableau, phase: 'drawn', players: [personal({ reserve: [c(4, 3)], stock: [c(7, 0)], drawn: c(11, 1) }), personal({ reserve: [c(12, 2)], stock: [c(7, 3)] })] }),
      'normal', false, false, 'photo')
    await expect(page.locator('.drawn .piece.selected')).toHaveCount(1)
    await expect.poll(() => page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && !(a.effect as KeyframeEffect).getTiming?.().iterations?.toString().includes('Infinity')).length)).toBe(0)
    // Each face shows its original artwork (the owner's choice), filling the card, unscaled and uncut. Covered cards in
    // a fan show their strip of the same artwork with a crisp rank and suit over its corner.
    const faces = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.surface .face-art')].map(art => {
      const img = art.querySelector<HTMLElement>('img.card.face')!, style = getComputedStyle(img)
      return {
        card: img.getAttribute('src')!.split('/').pop(), club: art.classList.contains('club-face'),
        picture: art.querySelectorAll('img.court-picture').length, court: art.classList.contains('court'), covered: !!art.closest('.lane .piece:not([data-count="1"])'),
        index: getComputedStyle(art.querySelector('.card-index')!).display,
        over: getComputedStyle(art, '::after').content, visible: style.visibility, scale: style.scale, clip: style.clipPath, transform: style.transform,
        fills: img.offsetLeft === 0 && img.offsetTop === 0 && img.offsetWidth === art.clientWidth && img.offsetHeight === art.clientHeight,
      }
    }))
    expect(faces.length).toBeGreaterThanOrEqual(12)
    expect(faces.filter(face => face.covered)).toHaveLength(2)
    for (const face of faces) expect(face, JSON.stringify(face)).toMatchObject({ club: false, picture: 0, index: face.covered ? 'grid' : 'none', over: 'none', visible: 'visible', scale: 'none', clip: 'none', transform: 'none', fills: true })
    expect(faces.filter(face => face.court).length).toBeGreaterThanOrEqual(3)
    // The tableau fan lies in a light arc: its end cards turn outward, the middle one stays upright. A left pile fans
    // out to the left, so its first card (in markup) is the rightmost.
    expect(await page.locator('[data-slot="tableau-0"] .piece').evaluateAll(pieces => pieces.map(piece => getComputedStyle(piece).rotate)))
      .toEqual(['2deg', '0deg', '-2deg'])
    expect(await page.locator('[data-slot="tableau-0"] .piece[data-count="1"]').evaluate(top => top.getBoundingClientRect().left
      < top.parentElement!.querySelector<HTMLElement>('.piece:not([data-count="1"])')!.getBoundingClientRect().left)).toBe(true)
  } finally { await context.close() }
})
test('a long side pile rests on its last card at the outer edge, and its slider reaches the first card, on both sides, flat and 3D, English and Hebrew', async ({ browser }) => {
  const c = (rank: number, suit: number) => suit * 13 + rank - 1
  const long = (suit: number) => [13, 12, 11, 10, 9, 8, 7].map((rank, n) => c(rank, n % 2 ? suit + 1 : suit))
  const tableau = [long(2), [c(6, 1)], [c(4, 1)], [c(3, 3)], long(0), [c(6, 3)], [c(2, 1)], [c(7, 3)]]
  for (const tableColor of ['emerald', 'photo']) for (const language of ['en', 'he']) {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true })
    try {
      const page = await context.newPage()
      const state = fixture({ tableau, players: [personal({ reserve: [c(4, 3)], stock: [c(6, 0)] }), personal({ reserve: [c(12, 2)], stock: [c(3, 0)] })] })
      await page.route('**/api/daily/*', route => route.fulfill({ json: { date: 'x', players: 0, winners: 0, top: [] } }))
      await page.addInitScript(({ s, language, tableColor }) => {
        localStorage.setItem('touch-language', language)
        localStorage.setItem('touch-saved-game-v1', JSON.stringify({ state: s, difficulty: 'normal', elapsed: 0, savedAt: Date.now() }))
        localStorage.setItem('touch-preferences-v1', JSON.stringify({ language, difficulty: 'normal', speed: 500, orientation: 'auto', tableColor, sound: false }))
        localStorage.setItem('touch-wallet-v1', JSON.stringify({ coins: 0, owned: ['table:photo'], recent: [], computerToday: 0, day: '', synced: true, kept: [] }))
      }, { s: state, language, tableColor })
      await page.goto('/')
      await page.getByRole('button', { name: /Continue your game|המשך/ }).first().click()
      await expect(page.locator('.lane[data-slot="tableau-0"] .piece')).toHaveCount(7)
      await page.waitForTimeout(1500)
      const where = (slot: string) => page.evaluate(slot => {
        const lane = document.querySelector<HTMLElement>(`.lane[data-slot="${slot}"]`)!, box = lane.querySelector('.fan-scroll')!.getBoundingClientRect()
        const inside = (r: DOMRect) => r.width > 0 && r.left >= box.left - 1 && r.right <= box.right + 1
        const last = lane.querySelector<HTMLElement>('.piece[data-count="1"]')!.getBoundingClientRect()
        const first = lane.querySelector<HTMLElement>('.fan > .piece')!.querySelector('.card-index')!.getBoundingClientRect()
        return { out: lane.dataset.out, overflow: lane.dataset.overflow, last: inside(last), first: inside(first),
          outer: lane.dataset.out === 'left' ? last.left - box.left < 6 : box.right - last.right < 6 }
      }, slot)
      const at = `${tableColor} ${language}`
      for (const [slot, out] of [['tableau-0', 'left'], ['tableau-4', 'right']] as const) {
        // At rest the last card is whole at the outer edge.
        expect(await where(slot), `${at} ${slot} at rest`).toMatchObject({ out, overflow: 'true', last: true, outer: true })
        // The slider's far end shows the first card's rank strip; a moment after letting go the pile glides back.
        const slider = page.locator(`.lane[data-slot="${slot}"] .fan-slider`), box = (await slider.boundingBox())!, y = box.y + box.height / 2
        const [from, to] = out === 'left' ? [box.x + 2, box.x + box.width - 2] : [box.x + box.width - 2, box.x + 2]
        await page.mouse.move(from, y)
        await page.mouse.down()
        await page.mouse.move(to, y, { steps: 8 })
        expect((await where(slot)).first, `${at} ${slot} first card at the far end`).toBe(true)
        await page.mouse.up()
        await expect.poll(async () => (await where(slot)).last, { timeout: 4000 }).toBe(true)
      }
    } finally { await context.close() }
  }
})
test('the Mahogany room lies in 3D in landscape on its landscape photograph, and other photo tables stay flat there', async ({ browser }) => {
  const prefs = (tableColor: string) => JSON.stringify({ language: 'en', difficulty: 'normal', speed: 500, orientation: 'auto', tableColor, sound: false })
  for (const [tableColor, plane] of [['photo', true], ['club', false]] as const) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, baseURL: 'http://127.0.0.1:4183' })
    await page.addInitScript(v => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('touch-preferences-v1', v); sessionStorage.setItem('seeded', '1') } }, prefs(tableColor))
    await page.goto('/')
    await playNow(page)
    const room = page.locator('.room')
    if (plane) await expect(room).toHaveClass(/\btable-plane\b/)
    else await expect(room).not.toHaveClass(/\btable-plane\b/)
    const surface = page.locator('.surface')
    const skewed = () => page.locator('.surface :is(.lane, .personal-pile)').evaluateAll(els => els.filter(el => { const m = new DOMMatrix(getComputedStyle(el).transform); return Math.abs(m.b) + Math.abs(m.c) > 0.01 }).length)
    if (plane) {
      await expect(surface).toHaveCSS('background-image', /photo-table-wide/)
      await expect.poll(skewed).toBeGreaterThan(4)
      // The joined plates sit at the top, over the far side of the table.
      const plate = await page.locator('.seat-name').first().boundingBox()
      expect(plate!.y).toBeLessThan(150)
    } else expect(await skewed()).toBe(0)
    await page.close()
  }
})
test('on a phone on its side the Mahogany room lies in 3D, with the buttons in a column beside the table', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, baseURL: 'http://127.0.0.1:4183' })
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('touch-preferences-v1', JSON.stringify({ language: 'en', difficulty: 'normal', speed: 500, orientation: 'auto', tableColor: 'photo', sound: false })); sessionStorage.setItem('seeded', '1') } })
  await page.goto('/')
  await playNow(page)
  await expect(page.locator('.room')).toHaveClass(/\btable-plane\b/)
  await expect(page.locator('.surface')).toHaveCSS('background-image', /photo-table-wide/)
  // The TOUCH button stands at the right, clear of the table's middle, and fully on screen.
  const touch = (await page.locator('button.touch').boundingBox())!
  expect(touch.x).toBeGreaterThan(844 * 0.75)
  expect(touch.x + touch.width).toBeLessThanOrEqual(844)
  expect(touch.width).toBeGreaterThan(120)
  // The far piles stay below the plates: the plates end above the highest pile on the table.
  const plate = (await page.locator('.seat-name').first().boundingBox())!
  const farthest = await page.locator('.surface :is(.lane, .personal-pile)').evaluateAll(els => Math.min(...els.map(el => el.getBoundingClientRect().top)))
  expect(plate.y + plate.height).toBeLessThanOrEqual(farthest + 1)
  await page.close()
})
test('the first game after the lessons is Easy and coached, and leaves the saved difficulty alone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  // The red King on the table takes the reserve Queen, so drawing first is refused; no foundation route exists.
  await page.evaluate(state => {
    localStorage.setItem('touch-intro-seen', '1')
    localStorage.setItem('touch-preferences-v1', JSON.stringify({ difficulty: 'hard' }))
    localStorage.setItem('touch-saved-game-v1', JSON.stringify({ state, difficulty: 'easy', learner: true, coaching: true, elapsed: 0, savedAt: Date.now() }))
  }, fixture({ tableau: [[25], [], [], [], [], [], [], []] }))
  await page.reload()
  await page.getByRole('button', { name: /Continue your game/ }).click()
  const coach = page.locator('.coach')
  await expect(coach).toContainText('Before you draw')
  // Easy table tools, though the saved preference is Hard.
  await expect(page.locator('.hint-button')).toBeVisible()
  await page.locator('button[data-stock="0"]').click()
  await expect(coach).toContainText('has to be played before you draw')
  await transfer(page, 'reserve-0', 'tableau-0')
  await expect(coach).not.toContainText('has to be played')
  // After ten quiet seconds on the learner's turn, one move is offered.
  await expect(coach).toContainText('Need a hand?', { timeout: 13_000 })
  await coach.getByRole('button', { name: 'Show me' }).click()
  await expect(page.locator('.hint-source')).toHaveCount(1)
  await coach.getByRole('button', { name: 'Stop help' }).click()
  await expect(coach).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('touch-saved-game-v1') ?? '{}'))
  expect(saved).toMatchObject({ learner: true, coaching: false, difficulty: 'easy' })
  await leaveTable(page)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('touch-preferences-v1') ?? '{}').difficulty)).toBe('hard')
})

test('settings: grouped, previewed, motion and contrast switches, learning links, and a reset that keeps purchases', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  // A player from before vibration had its own switch, with sound off and a chosen card back.
  await page.evaluate(() => {
    localStorage.setItem('touch-intro-seen', '1'); localStorage.setItem('touch-tutorial-complete', '1')
    localStorage.setItem('touch-gifts-v1', JSON.stringify(['jade']))
    localStorage.setItem('touch-preferences-v1', JSON.stringify({ sound: false, cardBack: 'jade', difficulty: 'hard', largeIndices: false }))
  })
  await page.reload()
  await page.getByRole('button', { name: 'Settings' }).click()
  const sheet = page.getByRole('dialog', { name: 'Settings' })
  await expect(sheet.locator('.settings-group h4')).toHaveText(['Sound & feel', 'Cards & help', 'Display', 'Learn', 'General'])
  await expect(sheet.getByRole('switch', { name: 'Sound', exact: true })).toHaveAttribute('aria-checked', 'false')
  await expect(sheet.getByRole('switch', { name: 'Vibration' })).toHaveAttribute('aria-checked', 'false')
  // The card marks preview follows the choice.
  await expect(sheet.locator('.marks-preview')).not.toHaveClass(/cards-large/)
  await sheet.getByRole('group', { name: 'Card marks' }).getByRole('button', { name: 'Large' }).click()
  await expect(sheet.locator('.marks-preview')).toHaveClass(/cards-large/)
  await sheet.getByRole('switch', { name: 'Reduce motion' }).click()
  await sheet.getByRole('switch', { name: 'High contrast' }).click()
  await sheet.getByRole('switch', { name: 'Beginner help' }).click()
  await expect(page.locator('html')).toHaveClass(/reduce-motion/)
  await expect(page.locator('html')).toHaveClass(/high-contrast/)
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT + '/settings-390.png', fullPage: true })
  // Saved at once, and still there after a reload.
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/reduce-motion/)
  let saved = await page.evaluate(() => JSON.parse(localStorage.getItem('touch-preferences-v1')!))
  expect(saved).toMatchObject({ sound: false, vibration: false, largeIndices: true, reduceMotion: true, highContrast: true, beginnerHelp: true, cardBack: 'jade', difficulty: 'hard' })
  await page.getByRole('button', { name: 'Settings' }).click()
  // Reset asks first, says what stays, and keeps the card back and difficulty.
  await sheet.getByRole('button', { name: 'Reset preferences' }).click()
  const confirm = sheet.getByRole('alertdialog', { name: 'Reset preferences?' })
  await expect(confirm).toContainText('Purchases, your account, coins, progress and language stay.')
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.locator('html')).toHaveClass(/reduce-motion/)
  await sheet.getByRole('button', { name: 'Reset preferences' }).click()
  await confirm.getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(sheet.getByRole('status')).toHaveText('Preferences reset.')
  await expect(page.locator('html')).not.toHaveClass(/reduce-motion|high-contrast|cards-large/)
  saved = await page.evaluate(() => JSON.parse(localStorage.getItem('touch-preferences-v1')!))
  expect(saved).toMatchObject({ sound: true, vibration: true, largeIndices: false, reduceMotion: false, highContrast: false, beginnerHelp: false, cardBack: 'jade', difficulty: 'hard' })
  // Learn opens the lessons straight from Settings.
  await sheet.getByRole('button', { name: /^Learn to play/ }).click()
  await expect(page.locator('.learn-progress')).toBeVisible()
})
test('beginner help coaches an ordinary Easy game against the computer', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem('touch-intro-seen', '1'); localStorage.setItem('touch-tutorial-complete', '1')
    localStorage.setItem('touch-preferences-v1', JSON.stringify({ beginnerHelp: true, difficulty: 'easy' }))
  })
  await page.reload()
  await playNow(page)
  await expect(page.getByRole('button', { name: 'Table menu' })).toBeVisible()
  await expect(page.locator('.coach')).toBeVisible({ timeout: 15_000 })
})
test('a double tap on a side pile spreads its cards large for a moment', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, crowded())
  const lane = page.locator('[data-slot="tableau-0"].lane')
  await lane.locator('.piece').last().dblclick()
  const peek = page.locator('.pile-peek')
  await expect(peek).toBeVisible()
  await expect(peek.locator('.pile-peek-card')).toHaveCount(12)
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'docs/screenshots/pile-peek-2.0.97.png' })
  await peek.click()
  await expect(peek).toHaveCount(0)
  // A single tap still only selects.
  await lane.locator('.piece').last().click()
  await expect(page.locator('.pile-peek')).toHaveCount(0)
})
test('one tap at the top, or the back gesture, asks to leave a computer game', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await playNow(page)
  await page.getByRole('button', { name: 'Leave game' }).click()
  const ask = page.getByRole('dialog', { name: 'Leave the table?' })
  await expect(ask).toBeVisible()
  await page.screenshot({ path: 'docs/screenshots/leave-button-2.0.100.png' })
  await ask.getByRole('button', { name: 'Cancel' }).click()
  await expect(ask).toHaveCount(0)
  // The phone's back gesture asks too, instead of leaving the site.
  await page.goBack()
  await expect(ask).toBeVisible()
  await ask.getByRole('button', { name: 'Leave game' }).click()
  await expect(page.locator('main.entry-lobby')).toBeVisible()
})
