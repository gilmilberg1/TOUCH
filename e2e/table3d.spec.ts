import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { applyAction, callTouch, createGame, demonstrate, type GameState } from '../src/engine'
import { fixture, personal } from '../tests/fixtures'
import { screen } from '../src/ui/session'
import { tableLayout, type CameraPreset } from '../src/ui/threeLayout'
import * as THREE from 'three'

function crowded(): GameState {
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
  const rest = Array.from({ length: 104 }, (_, id) => id).filter((id) => !used.has(id))
  return fixture({
    tableau,
    foundations,
    players: [
      personal({ reserve: rest.slice(0, 7), waste: rest.slice(7, 10), stock: rest.slice(10, 29) }),
      personal({ reserve: rest.slice(29, 37), waste: rest.slice(37, 40), stock: rest.slice(40) }),
    ],
  })
}

function proofState(): GameState {
  const tableau = [[8, 20], [], [], [], [], [], [], []]
  const foundations = [Array.from({ length: 8 }, (_, id) => id), [], [], [], [], [], [], []]
  const state = fixture({ tableau, foundations })
  const first = applyAction(state, 0, {
    kind: 'move',
    move: { from: { kind: 'tableau', index: 0 }, to: { kind: 'tableau', index: 1 } },
  })
  if (first.kind === 'rejected') throw new Error('Unable to prepare a public proof fixture.')
  const challenged = callTouch(first.state, 1)
  if (challenged.kind === 'rejected') throw new Error('Unable to prepare a TOUCH proof fixture.')
  return challenged.state
}

async function openPrototype(page: Page, state: GameState, camera: CameraPreset, mobile = false) {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.route(/\/src\/main\.tsx(?:\?.*)?$/, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
        import React from "/node_modules/.vite/deps/react.js";
        import ReactDOM from "/node_modules/.vite/deps/react-dom_client.js";
        import { ThreeTable } from "/src/ui/ThreeTable.tsx";
        import { screen } from "/src/ui/session.ts";
        import "/src/ui/table.css";
        const view = screen(${JSON.stringify(state)});
        ReactDOM.createRoot(document.getElementById("root")).render(
          React.createElement(ThreeTable, {
              view, camera: "${camera}", quality: "${mobile ? 'low' : 'medium'}",
              tableColor: "emerald", animationSpeed: 1, busy: false,
            send: command => document.querySelector(".three-stage")?.setAttribute("data-last-command", JSON.stringify(command)),
            onUnavailable: error => document.querySelector("#root")?.setAttribute("data-render-error", error.message)
          })
        );
      `,
    }),
  )
  await page.goto('/')
  await expect(page.getByTestId('three-stage')).toHaveAttribute('data-camera', camera)
  await expect(page.locator('canvas[data-webgl-ready="true"]')).toBeVisible({ timeout: 15000 })
  await page.waitForTimeout(mobile ? 1600 : 1600)
  expect(pageErrors).toEqual([])
}

async function openGame(page: Page, state: GameState) {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.route(/\/src\/main\.tsx(?:\?.*)?$/, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `
        import React from "/node_modules/.vite/deps/react.js";
        import ReactDOM from "/node_modules/.vite/deps/react-dom_client.js";
        import { App } from "/src/ui/App.tsx";
        ReactDOM.createRoot(document.getElementById("root")).render(
          React.createElement(App, { initial: ${JSON.stringify(state)} })
        );
      `,
    }),
  )
  await page.goto('/')
  await expect(page.getByRole('button', { name: state.proof ? 'Submit proof' : 'Call TOUCH' })).toBeVisible()
  expect(pageErrors).toEqual([])
}

async function project(layout: ReturnType<typeof tableLayout>, page: Page, preset: CameraPreset, position: [number, number, number]) {
  const stage = await page.locator('.three-stage').boundingBox()
  if (!stage) throw new Error('3D stage is not visible.')
  const aspect = stage.width / stage.height
  const fov = THREE.MathUtils.degToRad(36)
  const verticalFactor = preset === 'top' ? 1.04 : preset === 'cinematic' ? 0.94 : 0.83
  const elevation = preset === 'player' ? 0.82 : preset === 'cinematic' ? 1.12 : 1
  const forward = preset === 'player' ? 0.57 : preset === 'cinematic' ? 0.36 : 0.035
  const distance = Math.max(layout.width * 1.04 / aspect, layout.depth * verticalFactor) / (2 * Math.tan(fov / 2))
  const camera = new THREE.PerspectiveCamera(36, aspect, 0.1, 180)
  camera.position.set(distance * (preset === 'cinematic' ? 0.1 : 0), distance * elevation, distance * forward)
  camera.lookAt(0, 0.2, 0)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const point = new THREE.Vector3(...position).project(camera)
  return { x: stage.x + (point.x + 1) * stage.width / 2, y: stage.y + (1 - point.y) * stage.height / 2 }
}

for (const camera of ['player', 'cinematic', 'top'] as const) {
  test('3D prototype renders the exact TOUCH board in ' + camera + ' view', async ({ page }, info) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openPrototype(page, createGame(3), camera)
    await mkdir(info.outputDir, { recursive: true })
    await page.screenshot({ path: info.outputPath(camera + '-prototype.png'), fullPage: true, animations: 'disabled' })
  })
}

test('3D prototype frames a crowded 104-card board on mobile portrait and landscape', async ({ page }, info) => {
  const state = crowded()
  await page.setViewportSize({ width: 390, height: 844 })
  await openPrototype(page, state, 'player', true)
  await mkdir(info.outputDir, { recursive: true })
  await page.screenshot({ path: info.outputPath('mobile-portrait-prototype.png'), fullPage: false, animations: 'disabled' })
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(1800)
  await page.screenshot({ path: info.outputPath('mobile-landscape-prototype.png'), fullPage: false, animations: 'disabled' })
})

test('3D table raycasts tap and drag placements to the correct empty tableau slots', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const state = fixture({ tableau: [[20], [], [], [], [], [], [], []] })
  await openPrototype(page, state, 'player')
  const stage = await page.locator('.three-stage').boundingBox()
  if (!stage) throw new Error('3D stage is not visible.')
  const layout = tableLayout(screen(state), stage.width / stage.height)
  const card = layout.cards.find((item) => item.id === 20)!
  const source = await project(layout, page, 'player', [card.position[0], card.position[1] + 0.024, card.position[2]])
  const tapTarget = await project(layout, page, 'player', [layout.columnX[0], layout.top + 0.018, layout.rowZ[1]])
  await page.mouse.click(source.x, source.y)
  await expect(page.locator('.three-stage')).toHaveAttribute('data-animating-cards', '0')
  await page.mouse.click(tapTarget.x, tapTarget.y)
  await expect(page.locator('.three-stage')).toHaveAttribute(
    'data-last-command',
    JSON.stringify({ kind: 'play', action: { kind: 'move', move: { from: { kind: 'tableau', index: 0 }, to: { kind: 'tableau', index: 1 } } } }),
  )
  await expect(page.locator('.three-stage')).toHaveAttribute('data-animating-cards', '0')

  const outside = await project(layout, page, 'player', [layout.width / 2 - 1, layout.top + 0.018, 0])
  await page.mouse.move(source.x, source.y)
  await page.mouse.down()
  await page.mouse.move(outside.x, outside.y, { steps: 10 })
  await page.mouse.up()
  await expect(page.locator('.three-stage')).toHaveAttribute('data-dragging', 'false')
  await expect(page.locator('.three-stage')).toHaveAttribute(
    'data-last-command',
    JSON.stringify({ kind: 'play', action: { kind: 'move', move: { from: { kind: 'tableau', index: 0 }, to: { kind: 'tableau', index: 1 } } } }),
  )

  const dragTarget = await project(layout, page, 'player', [layout.columnX[0], layout.top + 0.018, layout.rowZ[2]])
  await page.mouse.move(source.x, source.y)
  await page.mouse.down()
  await page.mouse.move(dragTarget.x, dragTarget.y, { steps: 10 })
  await page.mouse.up()
  await expect(page.locator('.three-stage')).toHaveAttribute(
    'data-last-command',
    JSON.stringify({ kind: 'play', action: { kind: 'move', move: { from: { kind: 'tableau', index: 0 }, to: { kind: 'tableau', index: 2 } } } }),
  )
  await expect(page.locator('.three-stage')).toHaveAttribute('data-animating-cards', '0')

  await page.mouse.click(source.x, source.y)
  await expect(page.locator('.three-stage')).toHaveAttribute('data-animating-cards', '0')
  const finalTarget = await project(layout, page, 'player', [layout.columnX[0], layout.top + 0.018, layout.rowZ[3]])
  await page.mouse.click(finalTarget.x, finalTarget.y)
  await expect(page.locator('.three-stage')).toHaveAttribute(
    'data-last-command',
    JSON.stringify({ kind: 'play', action: { kind: 'move', move: { from: { kind: 'tableau', index: 0 }, to: { kind: 'tableau', index: 3 } } } }),
  )
})

test('3D fan selection submits the requested atomic chain transfer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const state = fixture({ tableau: [[8, 20], [], [], [], [], [], [], []] })
  await openPrototype(page, state, 'player')
  const stage = await page.locator('.three-stage').boundingBox()
  if (!stage) throw new Error('3D stage is not visible.')
  const layout = tableLayout(screen(state), stage.width / stage.height)
  const card = layout.cards.find((item) => item.id === 8)!
  const source = await project(layout, page, 'player', [
    card.position[0] - layout.cardWidth * 0.43,
    card.position[1] + 0.024,
    card.position[2],
  ])
  const destination = await project(layout, page, 'player', [
    layout.columnX[0],
    layout.top + 0.018,
    layout.rowZ[1],
  ])
  await page.mouse.click(source.x, source.y)
  await page.mouse.click(destination.x, destination.y)
  await expect(page.locator('.three-stage')).toHaveAttribute(
    'data-last-command',
    JSON.stringify({ kind: 'play', action: { kind: 'chain', from: 0, to: 1, count: 2 } }),
  )
})

test('3D drawn card is selected automatically for immediate placement', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const state = fixture({
    phase: 'drawn',
    players: [personal({ drawn: 20 }), personal({ stock: [44] })],
    tableau: [[8], [], [], [], [], [], [], []],
  })
  await openPrototype(page, state, 'player')
  const stage = await page.locator('.three-stage').boundingBox()
  if (!stage) throw new Error('3D stage is not visible.')
  const layout = tableLayout(screen(state), stage.width / stage.height)
  const target = await project(layout, page, 'player', [
    layout.columnX[0],
    layout.top + 0.018,
    layout.rowZ[1],
  ])
  await page.mouse.click(target.x, target.y)
  await expect(page.locator('.three-stage')).toHaveAttribute(
    'data-last-command',
    JSON.stringify({
      kind: 'play',
      action: {
        kind: 'move',
        move: { from: { kind: 'drawn', player: 0 }, to: { kind: 'tableau', index: 1 } },
      },
    }),
  )
})

test('switching renderers and 3D settings preserves the worker game and submits a move', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const state = fixture({ tableau: [[20], [], [], [], [], [], [], []] })
  await openGame(page, state)
  const originalCards = await page.locator('[data-card]').evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('data-card')),
  )

  await page.getByRole('button', { name: 'Table menu' }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Rendering mode').selectOption('3d')
  await page.getByLabel('Camera view').selectOption('cinematic')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.locator('canvas[data-webgl-ready="true"]')).toBeVisible({ timeout: 15000 })
  await expect(page.locator('.three-stage')).toHaveAttribute('data-camera', 'cinematic')

  await page.getByRole('button', { name: 'Table menu' }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Graphics quality').selectOption('low')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.locator('.three-stage')).toHaveAttribute('data-quality', 'low')
  await expect(page.locator('.three-stage')).toHaveAttribute('data-active-player', '0')

  await page.getByRole('button', { name: 'Table menu' }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Rendering mode').selectOption('2d')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.locator('[data-card="20"]')).toHaveAttribute('data-slot', 'tableau-0')
  expect(await page.locator('[data-card]').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-card'))))
    .toEqual(originalCards)

  await page.getByRole('button', { name: 'Table menu' }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Rendering mode').selectOption('3d')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.locator('canvas[data-webgl-ready="true"]')).toBeVisible({ timeout: 15000 })
  await page.waitForTimeout(1600)
  const stage = await page.locator('.three-stage').boundingBox()
  if (!stage) throw new Error('3D stage is not visible.')
  const layout = tableLayout(screen(state), stage.width / stage.height)
  const card = layout.cards.find((item) => item.id === 20)!
  const source = await project(layout, page, 'cinematic', [card.position[0], card.position[1] + 0.024, card.position[2]])
  const destination = await project(
    layout,
    page,
    'cinematic',
    [layout.columnX[0], layout.top + 0.018, layout.rowZ[1]],
  )
  await page.mouse.click(source.x, source.y)
  await page.mouse.click(destination.x, destination.y)
  await expect(page.getByRole('status')).toContainText('South to play')
  await expect(page.locator('.three-stage')).toHaveAttribute('data-animating-cards', '0')

  await page.getByRole('button', { name: 'Table menu' }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Rendering mode').selectOption('2d')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.locator('[data-card="20"]')).toHaveAttribute('data-slot', 'tableau-1')
})

test('3D proof mode demonstrates two actor-authorized public moves', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const state = proofState()
  await openGame(page, state)
  await page.getByRole('button', { name: 'Table menu' }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Rendering mode').selectOption('3d')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.locator('canvas[data-webgl-ready="true"]')).toBeVisible({ timeout: 15000 })
  await page.waitForTimeout(1600)

  const stage = await page.locator('.three-stage').boundingBox()
  if (!stage) throw new Error('3D stage is not visible.')
  const aspect = stage.width / stage.height
  const initialLayout = tableLayout(screen(state), aspect)
  const firstCard = initialLayout.cards.find((item) => item.id === 20)!
  const firstSource = await project(initialLayout, page, 'player', [
    firstCard.position[0],
    firstCard.position[1] + 0.024,
    firstCard.position[2],
  ])
  const tableauTarget = await project(initialLayout, page, 'player', [
    initialLayout.columnX[0],
    initialLayout.top + 0.018,
    initialLayout.rowZ[1],
  ])
  await page.mouse.click(firstSource.x, firstSource.y)
  await page.mouse.click(tableauTarget.x, tableauTarget.y)
  await expect(page.getByRole('status')).toContainText('1 proof move')
  await expect(page.locator('.three-stage')).toHaveAttribute('data-animating-cards', '0')

  const afterFirst = demonstrate(state, 1, {
    from: { kind: 'tableau', index: 0 },
    to: { kind: 'tableau', index: 1 },
  })
  if (afterFirst.kind === 'rejected') throw new Error('Unable to advance the expected public proof fixture.')
  const nextLayout = tableLayout(screen(afterFirst.state), aspect)
  const exposed = nextLayout.cards.find((item) => item.id === 8)!
  const exposedSource = await project(nextLayout, page, 'player', [
    exposed.position[0],
    exposed.position[1] + 0.024,
    exposed.position[2],
  ])
  const foundationCard = nextLayout.cards.find((item) => item.id === 7)!
  const foundationTarget = await project(nextLayout, page, 'player', [
    foundationCard.position[0],
    foundationCard.position[1] + 0.024,
    foundationCard.position[2],
  ])
  await page.mouse.click(exposedSource.x, exposedSource.y)
  await expect(page.locator('.three-stage')).toHaveAttribute('data-animating-cards', '0')
  await page.mouse.click(foundationTarget.x, foundationTarget.y)
  await expect(page.getByRole('status')).toContainText('Submit or reset this demonstration.')
})

test('3D renderer failure returns to the 2D board', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null
        return Reflect.apply(original, this, [type, ...args])
      },
    })
  })
  await openGame(page, fixture({ tableau: [[20], [], [], [], [], [], [], []] }))
  await page.getByRole('button', { name: 'Table menu' }).click()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByLabel('Rendering mode').selectOption('3d')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.locator('[data-card="20"]')).toHaveAttribute('data-slot', 'tableau-0')
  await expect(page.getByRole('status')).toContainText('3D rendering failed; switched to 2D.')
  await expect(page.locator('.three-stage')).toHaveCount(0)
})
