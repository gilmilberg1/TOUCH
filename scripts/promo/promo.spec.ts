import { test, type Browser, type Locator, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createGame, listMoves, publicPosition, type Card, type GameState, type Slot } from '../../src/engine'
import { emptySlots, fixture, personal } from '../../tests/fixtures'

/**
 * Where scene clips, audio, timing notes and rendered stills go; compose.mjs reads the same folder.
 * It is outside test-results because Playwright empties that folder on every run.
 */
const OUT = path.resolve(process.env.PROMO_OUT ?? path.join(tmpdir(), 'touch-promo'))

/** Card id for a rank (1-13) and suit (0 clubs, 1 diamonds, 2 spades, 3 hearts) from deck 0 or 1. */
const c = (rank: number, suit: number, deck = 0): Card => deck * 52 + suit * 13 + rank - 1
const run = (from: number, to: number, suit: number, deck = 0) => Array.from({ length: to - from + 1 }, (_, i) => c(from + i, suit, deck))

type Stage = { android?: boolean; seed?: number; initial?: GameState; saved?: { state: GameState; elapsed: number } }
type Scene = { page: Page; mark: (name: string) => void }

/** Opens a phone-sized page that looks like the Android app, with a visible finger and recorded game audio. */
async function stage(browser: Browser, setup: Stage, viewport = { width: 390, height: 844 }, scale = 2): Promise<Page> {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, hasTouch: false })
  const page = await context.newPage()
  await page.addInitScript(({ android, seed, initial, saved }) => {
    const w = window as unknown as Record<string, unknown>
    if (saved && !sessionStorage.getItem('promo-saved')) {
      localStorage.setItem('touch-saved-game-v1', JSON.stringify({ ...saved, difficulty: 'normal', savedAt: Date.now() }))
      sessionStorage.setItem('promo-saved', '1')
    }
    localStorage.setItem('touch-preferences-v1', JSON.stringify({ language: 'en', difficulty: 'normal', speed: 500, orientation: 'auto', tableColor: 'emerald', sound: true }))
    localStorage.setItem('touch-tutorial-complete', '1')
    if (android) w.TouchAndroid = { vibrate() {}, share() {}, shareText() {} }
    // The table worker plays the scene's game and answers quiet hint requests (id -1, ignored by the app).
    const NativeWorker = Worker
    w.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        w.table = this
        this.addEventListener('message', (e: MessageEvent) => {
          if (e.data?.kind === 'hint' && e.data.id === -1) (w.hintReply as (a: unknown) => void)?.(e.data.action)
        })
      }
      override postMessage(request: { kind?: string; mode?: string }) {
        if (request?.kind === 'start' && request.mode === 'computer')
          request = { ...request, ...(seed !== undefined ? { seed } : {}), ...(initial ? { initial } : {}) }
        super.postMessage(request)
      }
    }
    w.hint = () => new Promise(resolve => { w.hintReply = resolve; (w.table as Worker).postMessage({ kind: 'hint', seed: 7, budget: 15000, id: -1 }) })
    // Record exactly what the game plays: every sound goes to a recorder instead of the speakers.
    const NativeAudio = AudioContext
    w.AudioContext = class extends NativeAudio {
      private tap: MediaStreamAudioDestinationNode
      constructor(options?: AudioContextOptions) {
        super(options)
        this.tap = this.createMediaStreamDestination()
        const recorder = new MediaRecorder(this.tap.stream, { mimeType: 'audio/webm;codecs=opus' })
        const chunks: Blob[] = []
        recorder.ondataavailable = e => chunks.push(e.data)
        recorder.start()
        w.audioStart = Date.now() / 1000
        w.audioStop = () => new Promise<string>(resolve => {
          recorder.onstop = async () => {
            const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer())
            let text = ''
            for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
            resolve(btoa(text))
          }
          recorder.stop()
        })
      }
      override get destination() { return (this.tap ?? super.destination) as unknown as AudioDestinationNode }
    }
    // A soft fingertip that follows the pointer, kept in the top layer above dialogs.
    addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style')
      style.textContent = `#promo-finger{position:fixed;inset:auto;left:0;top:0;width:46px;height:46px;margin:0;padding:0;border:0;border-radius:50%;
        background:radial-gradient(circle,#fffffff0 0 26%,#ffffff70 46%,#ffffff00 70%);box-shadow:0 0 0 2px #ffffff60,0 6px 18px #0006;
        pointer-events:none;opacity:0;transition:opacity .25s,scale .12s;translate:-200px -200px;overflow:visible}
        #promo-finger.on{opacity:.92}#promo-finger.down{scale:.78}`
      document.head.append(style)
      const finger = document.createElement('div')
      finger.id = 'promo-finger'
      finger.popover = 'manual'
      document.body.append(finger)
      finger.showPopover()
      addEventListener('pointermove', e => { finger.style.translate = `${e.clientX - 23}px ${e.clientY - 23}px` }, true)
      addEventListener('pointerdown', () => finger.classList.add('down'), true)
      addEventListener('pointerup', () => finger.classList.remove('down'), true)
      w.finger = (on: boolean) => { finger.hidePopover(); finger.showPopover(); finger.classList.toggle('on', on) }
    })
  }, setup)
  return page
}

let pointer = { x: 195, y: 760 }
/** Moves the finger in real time so the motion is visible on video. */
async function glide(page: Page, x: number, y: number, ms = 260) {
  const steps = Math.max(4, Math.round(ms / 16)), from = pointer
  for (let i = 1; i <= steps; i++) {
    const k = i / steps, e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
    await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e)
    await page.waitForTimeout(16)
  }
  pointer = { x, y }
}
async function centre(target: Locator) {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
async function finger(page: Page, on: boolean) { await page.evaluate(v => (window as unknown as { finger?: (on: boolean) => void }).finger?.(v), on) }
async function tap(page: Page, target: Locator, hold = 110) {
  const { x, y } = await centre(target)
  await finger(page, true)
  await glide(page, x, y)
  await page.mouse.down(); await page.waitForTimeout(hold); await page.mouse.up()
  await page.waitForTimeout(120)
}
async function drag(page: Page, from: Locator, to: Locator) {
  const a = await centre(from), b = await centre(to)
  await finger(page, true)
  await glide(page, a.x, a.y)
  await page.mouse.down(); await page.waitForTimeout(90)
  pointer = a
  await glide(page, b.x, b.y, 420)
  await page.waitForTimeout(60); await page.mouse.up()
  await page.waitForTimeout(160)
}
async function flick(page: Page, from: Locator) {
  const a = await centre(from)
  await finger(page, true)
  await glide(page, a.x, a.y)
  await page.mouse.down()
  for (let i = 1; i <= 6; i++) { await page.mouse.move(a.x, a.y - i * 16); await page.waitForTimeout(16) }
  await page.mouse.up()
  pointer = { x: a.x, y: a.y - 96 }
  await page.waitForTimeout(200)
}
const pile = (page: Page, slot: string) => page.locator(`button[data-slot="${slot}"]`).last()
const key = (slot: Slot) => 'index' in slot ? `${slot.kind}-${slot.index}` : `${slot.kind}-${slot.player}`

/** Records a scene with the DevTools screencast (sharp JPEG frames with timestamps) and the game's own audio. */
async function capture(page: Page, name: string, act: (scene: Scene) => Promise<void>) {
  const dir = path.join(OUT, name)
  await rm(dir, { recursive: true, force: true })
  await mkdir(path.join(dir, 'frames'), { recursive: true })
  const cdp = await page.context().newCDPSession(page)
  const frames: { file: string; t: number }[] = [], writes: Promise<void>[] = []
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const file = String(frames.length).padStart(5, '0') + '.jpg'
    frames.push({ file, t: metadata.timestamp ?? Date.now() / 1000 })
    writes.push(writeFile(path.join(dir, 'frames', file), Buffer.from(data, 'base64')))
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined)
  })
  const size = page.viewportSize()!
  const scale = await page.evaluate(() => devicePixelRatio)
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: Math.round(size.width * scale), maxHeight: Math.round(size.height * scale), everyNthFrame: 1 })
  const start = Date.now() / 1000
  const marks: Record<string, number> = {}
  await act({ page, mark: name => { marks[name] = Date.now() / 1000 - start } })
  await page.waitForTimeout(400)
  await cdp.send('Page.stopScreencast')
  await Promise.all(writes)
  const audio = await page.evaluate(async () => {
    const w = window as unknown as { audioStop?: () => Promise<string>; audioStart?: number }
    return w.audioStop ? { data: await w.audioStop(), start: w.audioStart! } : null
  })
  if (audio) await writeFile(path.join(dir, 'audio.webm'), Buffer.from(audio.data, 'base64'))
  // Variable frame timing becomes a steady 30 fps clip that starts at `start`.
  const list = frames.map((f, i) => `file 'frames/${f.file}'\nduration ${Math.max(0.001, (frames[i + 1]?.t ?? f.t + 0.4) - f.t).toFixed(4)}`)
  await writeFile(path.join(dir, 'frames.txt'), list.join('\n') + `\nfile 'frames/${frames.at(-1)!.file}'\n`)
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'frames.txt', '-vf', 'fps=30,format=yuv420p',
    '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', 'clip.mp4'], { cwd: dir })
  await writeFile(path.join(dir, 'timing.json'), JSON.stringify({
    // Seconds from the clip's first frame.
    marks: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, +(v + start - frames[0].t).toFixed(3)])),
    audioOffset: audio ? +(audio.start - frames[0].t).toFixed(3) : null,
    frames: frames.length, seconds: +(frames.at(-1)!.t - frames[0].t).toFixed(3),
  }, null, 2))
  await page.context().close()
}

/** A seed where the player starts and can already reach a foundation. */
function pickSeed() {
  for (let seed = 11; seed < 2000; seed++) {
    const game = createGame(seed)
    if (game.end || game.position.active !== 0) continue
    const moves = listMoves(publicPosition(game.position))
    if (moves.some(m => m.to.kind === 'foundation') && moves.length >= 4) return seed
  }
  return 11
}

/** Plays the player's turns from quiet hints: drags for moves, taps to draw, a flick to discard. */
async function playTurns(page: Page, seconds: number) {
  const until = Date.now() + seconds * 1000
  const hintButton = page.locator('.hint-button')
  while (Date.now() < until) {
    if (!(await hintButton.isEnabled().catch(() => false))) { await page.waitForTimeout(120); continue }
    const action = await page.evaluate(() => (window as unknown as { hint: () => Promise<{ kind: string; move?: { from: Slot; to: Slot } } | undefined> }).hint())
    if (!action) { await page.waitForTimeout(150); continue }
    if (action.kind === 'move' && action.move) await drag(page, pile(page, key(action.move.from)), pile(page, key(action.move.to)))
    else if (action.kind === 'draw') await tap(page, page.locator('[data-stock="0"]').first())
    else if (action.kind === 'discard') await flick(page, pile(page, 'drawn-0'))
    else if (action.kind === 'pass') await tap(page, page.getByRole('button', { name: 'Pass turn', exact: true }))
    await page.waitForTimeout(260)
  }
  await finger(page, false)
}

test('scene 1: the app opens and the lobby comes in', async ({ browser }) => {
  const page = await stage(browser, { android: true }, { width: 432, height: 768 }, 2.5)
  await capture(page, 'hook', async () => {
    await page.goto('./')
    await page.waitForTimeout(3600)
  })
})

test('scenes 2 and 3: a new game is dealt and played', async ({ browser }) => {
  const page = await stage(browser, { android: true, seed: pickSeed() })
  await page.goto('./')
  await page.waitForTimeout(2600)
  pointer = { x: 195, y: 900 }
  await capture(page, 'play', async ({ mark }) => {
    await page.waitForTimeout(300)
    await tap(page, page.getByRole('button', { name: 'Play against the computer' }))
    mark('tap')
    await page.locator('.room .surface').waitFor()
    mark('table')
    await page.locator('.opening-pack').first().waitFor({ state: 'detached', timeout: 5000 }).catch(() => undefined)
    mark('dealt')
    await playTurns(page, 12)
    mark('end')
  })
})

/** A believable mid-game table where the player's reserve queen hides a two-move route to a foundation. */
function touchState(): GameState {
  const tableau = emptySlots()
  tableau[0] = [c(13, 3, 1), c(9, 0), c(8, 1)]      // K♥ · 9♣ under 8♦: the missed route
  tableau[3] = [c(13, 2), c(12, 3), c(11, 0)]       // K♠ Q♥ J♣
  tableau[4] = [c(13, 1), c(12, 0, 1)]              // K♦ Q♣
  tableau[5] = [c(7, 3, 1)]                         // 7♥
  tableau[6] = [c(13, 3, 0), c(12, 2, 1), c(11, 1, 1), c(10, 2, 1)] // K♥ Q♠ J♦ 10♠
  tableau[7] = [c(5, 0, 1)]                         // 5♣
  const foundations = emptySlots()
  foundations[0] = run(1, 8, 0)
  foundations[1] = run(1, 6, 1)
  foundations[2] = run(1, 4, 2)
  foundations[3] = run(1, 2, 3)
  foundations[4] = run(1, 3, 0, 1)
  return fixture({
    tableau, foundations,
    players: [
      personal({ reserve: [c(3, 2, 1), c(9, 1, 1), c(6, 2, 1), c(12, 0)], stock: [c(4, 3), c(2, 1, 1), c(10, 3, 1), c(8, 2, 1), c(6, 0, 1)], waste: [c(9, 3, 1), c(3, 1, 1)] }),
      personal({ reserve: [c(4, 1, 1), c(8, 0, 1), c(12, 1, 1)], stock: [c(6, 3), c(7, 0, 1), c(10, 1, 1), c(2, 3, 1)], waste: [c(5, 2, 1)] }),
    ],
  })
}

test('scene 4: a missed route and the computer calls TOUCH', async ({ browser }) => {
  const page = await stage(browser, { android: true, initial: touchState() })
  await page.goto('./')
  await page.waitForTimeout(2600)
  pointer = { x: 195, y: 900 }
  await capture(page, 'touch', async ({ mark }) => {
    await tap(page, page.getByRole('button', { name: 'Play against the computer' }))
    await page.locator('.room .surface').waitFor()
    await page.waitForTimeout(700)
    mark('table')
    await drag(page, pile(page, 'reserve-0'), pile(page, 'tableau-2'))
    mark('moved')
    await finger(page, false)
    const next = page.getByRole('button', { name: 'Next proof move' })
    await next.waitFor({ timeout: 15000 })
    mark('called')
    await page.waitForTimeout(1500)
    await tap(page, next)
    await page.waitForTimeout(900)
    await tap(page, next)
    mark('proved')
    await finger(page, false)
    await page.waitForTimeout(1600)
    mark('end')
  })
})

test('scene 5: the computer, a friend, or the daily deal', async ({ browser }) => {
  const page = await stage(browser, { android: true })
  await page.goto('./')
  await page.waitForTimeout(2600)
  pointer = { x: 195, y: 900 }
  await capture(page, 'modes', async ({ mark }) => {
    await tap(page, page.getByRole('button', { name: 'Settings' }))
    mark('settings')
    await page.waitForTimeout(350)
    await tap(page, page.locator('.settings-sheet').getByRole('button', { name: 'Expert', exact: true }))
    await page.waitForTimeout(500)
    await tap(page, page.locator('.settings-sheet').getByRole('button', { name: 'Close dialog' }))
    await page.waitForTimeout(250)
    mark('friend')
    await tap(page, page.getByRole('button', { name: 'Play with a friend' }))
    await page.getByText('Your table is ready').waitFor({ timeout: 10000 }).catch(() => undefined)
    await finger(page, false)
    await page.waitForTimeout(1200)
    await tap(page, page.getByRole('button', { name: /Back to home/ }))
    await page.waitForTimeout(500)
    mark('daily')
    await tap(page, page.locator('.daily-medal'))
    await finger(page, false)
    await page.waitForTimeout(1600)
    mark('end')
  })
})

/** The last reserve card goes home over well-filled foundations. */
function winState(): GameState {
  const tableau = emptySlots()
  tableau[1] = [c(13, 1, 1), c(12, 2, 1)]
  tableau[2] = [c(11, 3)]
  tableau[5] = [c(13, 2), c(12, 3, 1), c(11, 2, 1)]
  tableau[6] = [c(10, 3, 1)]
  const foundations = [run(1, 12, 0), run(1, 10, 1), run(1, 11, 2), run(1, 9, 3), run(1, 7, 0, 1), run(1, 9, 1, 1), run(1, 8, 2, 1), run(1, 6, 3, 1)]
  const state = fixture({
    tableau, foundations,
    players: [personal({ reserve: [c(13, 0)] }), personal({ reserve: [c(12, 3), c(13, 3, 1)], stock: [c(11, 1), c(12, 1), c(13, 0, 1)], waste: [c(8, 0, 1)] })],
  })
  // A played-out round: earlier turns as plain draws, so the result shows a believable action count.
  // Repetition checks are off because these entries share one position.
  const history = Array.from({ length: 42 }, (_, i) => ({ kind: 'action' as const, actor: (i % 2) as 0 | 1, action: { kind: 'draw' as const }, before: state.position, moves: [] }))
  // The computer drew last, so the player's turn starts now and nothing earlier can be disputed.
  return { ...state, history, turnStart: history.length, repeatLimit: null }
}

test('scene 6: the last card goes home and the player wins', async ({ browser }) => {
  const page = await stage(browser, { android: true, saved: { state: winState(), elapsed: 187_000 } })
  await page.goto('./')
  await page.waitForTimeout(2600)
  pointer = { x: 195, y: 900 }
  await capture(page, 'win', async ({ mark }) => {
    await tap(page, page.getByRole('button', { name: /Continue your game/ }))
    await page.locator('.room .surface').waitFor()
    await page.waitForTimeout(600)
    mark('table')
    await drag(page, pile(page, 'reserve-0'), pile(page, 'foundation-0'))
    await finger(page, false)
    mark('won')
    await page.getByRole('heading', { name: 'You win' }).waitFor({ timeout: 8000 })
    mark('result')
    await page.waitForTimeout(1800)
    mark('end')
  })
})

/** Video frame layout shared with compose.mjs: the phone screen sits under the caption band. */
const LAYOUT = { width: 1080, height: 1920, screen: { x: 220, y: 465, w: 640, h: 1385 }, bezel: 14, radius: 52 }

/** Scene captions; *starred* words are highlighted. The Arabic wording should be reviewed by a native speaker. */
const CAPTIONS = {
  en: ['A card race *for two*', 'One shared table. *Two rivals.*', 'Every move can open a route *for your rival*',
    'Missed a route? *TOUCH!*', 'The computer, a friend, or *the Daily Deal*', 'Empty your piles first. *Win.*'],
  ar: ['سباق ورق *بين لاعبَين*', 'طاولة واحدة. *منافسان.*', 'كل نقلة قد تفتح طريقًا *لخصمك*',
    'فاتك طريق؟ *TOUCH!*', 'ضد الكمبيوتر، مع صديق، أو *تحدّي اليوم*', 'أفرغ أوراقك أولًا *وفُز!*'],
}
const END_CARD = {
  en: { tag: 'A card race for two', line: 'Free · No ads · Android &amp; Web' },
  ar: { tag: 'سباق ورق بين لاعبَين', line: 'مجاني · بلا إعلانات · أندرويد والويب' },
}

/** Arabic font files from @fontsource/cairo, fetched once into the output folder (not a project dependency). */
async function cairo() {
  const dir = path.join(OUT, 'fonts')
  const files = path.join(dir, 'package', 'files')
  if (!existsSync(files)) {
    await mkdir(dir, { recursive: true })
    const tgz = execFileSync('npm', ['pack', '@fontsource/cairo@5.3.0', '--silent', '--pack-destination', dir], { encoding: 'utf8' }).trim().split('\n').at(-1)!
    execFileSync('tar', ['-xzf', tgz], { cwd: dir })
  }
  return files
}

async function fontFaces() {
  const font = async (file: string) => `url(data:font/woff2;base64,${(await readFile(file)).toString('base64')})`
  const serif = 'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400'
  const sans = 'node_modules/@fontsource/instrument-sans/files/instrument-sans-latin'
  const ar = await cairo()
  return `@font-face{font-family:Serif;src:${await font(serif + '-normal.woff2')}}
    @font-face{font-family:Serif;font-style:italic;src:${await font(serif + '-italic.woff2')}}
    @font-face{font-family:Sans;font-weight:600;src:${await font(sans + '-600-normal.woff2')}}
    @font-face{font-family:Sans;font-weight:700;src:${await font(sans + '-700-normal.woff2')}}
    @font-face{font-family:CairoAr;font-weight:800;src:${await font(path.join(ar, 'cairo-arabic-800-normal.woff2'))}}
    @font-face{font-family:CairoAr;font-weight:700;src:${await font(path.join(ar, 'cairo-arabic-700-normal.woff2'))}}
    @font-face{font-family:CairoLat;font-weight:800;src:${await font(path.join(ar, 'cairo-latin-800-normal.woff2'))}}
    @font-face{font-family:CairoLat;font-weight:700;src:${await font(path.join(ar, 'cairo-latin-700-normal.woff2'))}}`
}

const words = (text: string) => text.replace(/&(?!amp;)/g, '&amp;').replace(/</g, '&lt;')
  .replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/TOUCH!?/g, '<bdi dir="ltr">$&</bdi>')

test('stills: captions, background, phone frame and end cards', async ({ browser }) => {
  const dir = path.join(OUT, 'stills')
  await mkdir(dir, { recursive: true })
  const page = await (await browser.newContext({ viewport: { width: LAYOUT.width, height: LAYOUT.height } })).newPage()
  const faces = await fontFaces()
  const splash = `data:image/webp;base64,${(await readFile('src/ui/touch-splash.webp')).toString('base64')}`
  const icon = `data:image/png;base64,${(await readFile('docs/store/icon-512.png')).toString('base64')}`
  const { x, y, w, h } = LAYOUT.screen, b = LAYOUT.bezel
  const room = (dim: number) => `<div style="position:absolute;inset:-80px;background:url(${splash}) center 52%/cover;filter:blur(30px) brightness(${dim}) saturate(1.15)"></div>
    <div style="position:absolute;inset:0;background:radial-gradient(ellipse at 50% 42%,transparent 25%,#000b 100%)"></div>`
  const shot = async (name: string, body: string, transparent = true) => {
    await page.setContent(`<!doctype html><html><head><style>${faces}
      html,body{margin:0;width:${LAYOUT.width}px;height:${LAYOUT.height}px;overflow:hidden;background:${transparent ? 'transparent' : '#06120f'}}
      .cap{position:absolute;left:64px;right:64px;display:grid;place-items:center;text-align:center}
      .cap p{margin:0;text-wrap:balance;text-shadow:0 6px 30px #000d,0 2px 6px #000a}
      .en p{font:400 96px/1.02 Serif;color:#f8eed6;letter-spacing:-.01em}.en em{font-style:italic;color:#e8c77f}
      .ar p{font:800 78px/1.38 CairoAr,CairoLat;color:#f8eed6}.ar em{font-style:normal;color:#e8c77f}
      .ar bdi{font-family:Sans;font-weight:700;letter-spacing:.06em}
    </style></head><body>${body}</body></html>`)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: path.join(dir, name), omitBackground: transparent })
  }
  await shot('background.png', `${room(.4)}
    <div style="position:absolute;left:${x - b}px;top:${y - b}px;width:${w + 2 * b}px;height:${h + 2 * b}px;border-radius:${LAYOUT.radius + b}px;
      box-shadow:0 46px 110px #000d,0 0 90px #e2c58126"></div>`, false)
  await shot('bezel.png', `<div style="position:absolute;left:${x - b}px;top:${y - b}px;width:${w}px;height:${h}px;border:${b}px solid #0b0d0c;
    border-radius:${LAYOUT.radius + b}px;box-shadow:0 0 0 2px #3a3d3b,0 0 0 3px #00000080"></div>`)
  for (const lang of ['en', 'ar'] as const) {
    const dirAttr = lang === 'ar' ? ' dir="rtl" lang="ar"' : ' lang="en"'
    for (const [i, text] of CAPTIONS[lang].entries()) {
      // The opening scene is full screen, so its caption gets a soft shade over the room.
      const hook = i === 0
      await shot(`caption-${lang}-${i + 1}.png`, `${hook ? '<div style="position:absolute;inset:0 0 auto;height:760px;background:linear-gradient(#000c,#0009 55%,#0000)"></div>' : ''}
        <div class="cap ${lang}"${dirAttr} style="top:${hook ? 190 : 20}px;height:${hook ? 400 : y - 40}px"><p>${words(text)}</p></div>`)
    }
    const card = END_CARD[lang]
    const tag = lang === 'ar' ? 'font:800 70px/1.3 CairoAr,CairoLat' : 'font:italic 400 84px/1.05 Serif'
    const line = lang === 'ar' ? 'font:700 42px/1.4 CairoAr,CairoLat' : 'font:600 40px/1.3 Sans;letter-spacing:.02em'
    await shot(`end-${lang}.png`, `${room(.3)}
      <div${dirAttr} style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;text-align:center;padding:0 70px 80px">
        <img src="${icon}" style="width:280px;height:280px;border-radius:64px;box-shadow:0 30px 80px #000c,0 0 0 2px #e2c58155">
        <div style="font:700 112px/1 Sans;letter-spacing:.24em;margin-inline-start:.24em;color:#e8c77f;text-shadow:0 6px 30px #000c" dir="ltr">TOUCH</div>
        <div style="${tag};color:#f8eed6;text-shadow:0 4px 20px #000c">${card.tag}</div>
        <div style="${line};color:#c9d6cf">${card.line}</div>
        <div dir="ltr" style="margin-top:22px;padding:24px 46px;border:2px solid #e2c581;border-radius:999px;color:#f1d792;background:#06120fb0;font:700 42px/1 Sans;letter-spacing:.01em">gilmilberg1.github.io/TOUCH</div>
      </div>`, false)
  }
  await writeFile(path.join(OUT, 'layout.json'), JSON.stringify(LAYOUT, null, 2))
  await page.context().close()
})
